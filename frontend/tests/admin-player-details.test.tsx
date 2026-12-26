import { DEFAULT_AVATAR } from "@shared/avatar";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AdminPlayerDetails, AdminPlayerResponse } from "@shared/types";
import { AdminPlayerScreen, dateTime } from "../src/components/AdminScreens";
import { PAGES } from "../src/menus";

// Covers docs/design/admin.md (the app), and the admin icon.

const DETAILS: AdminPlayerDetails = {
  level: 2,
  levelProgress: { sum: 13, next: 20 },
  skills: [
    { skill: "fishing", level: 1, xp: 4, xpToNext: 10, chance: 50 },
    { skill: "mining", level: 4, xp: 12, xpToNext: 40, chance: 53 },
  ],
  plots: [
    {
      plot: 1,
      slots: [
        { slot: 1, crop: "strawberry", wateredDays: 3, wateredToday: true, ripe: false, fruited: true },
        { slot: 2, crop: "strawberry", wateredDays: 3, wateredToday: true, ripe: false },
        { slot: 3, crop: "strawberry", wateredDays: 3, wateredToday: false, ripe: false },
        { slot: 4, crop: null, wateredDays: 0, wateredToday: false, ripe: false },
      ],
    },
  ],
  barns: [{ barn: 1, stalls: [{ id: "c1", name: "Bessie", fed: true, milkedToday: false }, null, null, null], trough: 1 }],
  coops: [{ coop: 1, nests: [null, { id: "h1", name: "Peep", fed: false, gatheredToday: true }, null, null], trough: 0 }],
  kennels: [{ kennel: 1, dogs: [{ id: "d1", name: "Biscuit", coat: "black-tan", wentToday: true, fed: true, trough: 1 }, null, null, null], trough: 1 }],
  dogs: [],
  battle: { id: "b1", enemy: "sasquatch", placeId: "acornwhistle-woods", enemyHp: 4, enemyHpMax: 6, turn: 2, status: "active" },
  blackjack: { id: "h", turn: 1, status: "active", player: [{ rank: "10", suit: "hearts" }, { rank: "6", suit: "clubs" }], dealer: [{ rank: "K", suit: "spades" }, null], playerTotal: 16, dealerTotal: 10, goldWon: 0 },
  letters: 2,
};

const ANSWER: AdminPlayerResponse = {
  player: {
    id: "farm-pal",
    userName: "Gumdrop7",
    iconId: "fox", avatar: DEFAULT_AVATAR, armor: null,
    farmName: "Gum Farm",
    farmIconId: "cottage",
    joinedAt: Date.UTC(2026, 11, 1, 9, 5),
    lastPlayedAt: Date.UTC(2026, 11, 19, 21, 42),
    level: 2,
    stats: { dayCount: 4, energy: 80, health: 9, plots: 1, barns: 1, coops: 1 },
  },
  items: [{ itemId: "gold", quantity: 12 }],
  details: DETAILS,
};

function serve(answer: AdminPlayerResponse) {
  vi.stubGlobal("fetch", vi.fn(async () => Response.json(answer)));
}

afterEach(() => vi.unstubAllGlobals());

describe("ADMIN-3: date and time in the phone's time zone", () => {
  it("\"Dec 19, 2026, 9:42 PM\" style, or never", () => {
    expect(dateTime(Date.UTC(2026, 11, 19, 12, 42))).toMatch(/^Dec 1[89], 2026, \d{1,2}:42 (AM|PM)$/);
    expect(dateTime(Date.UTC(2026, 11, 19, 12, 42))).toBe(new Date(Date.UTC(2026, 11, 19, 12, 42)).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }));
    expect(dateTime(null)).toBe("never");
  });
});

describe("ADMIN-4: a player's tabs", () => {
  it("Summary first: level, way to the next, a battle, a Blackjack hand, letters; joined and last played with times", async () => {
    serve(ANSWER);
    render(<AdminPlayerScreen id="farm-pal" />);
    const tabs = within(await screen.findByRole("tablist", { name: "Player" })).getAllByRole("tab");
    expect(tabs.map((t) => t.textContent)).toEqual(["Summary", "Bag", "Skills", "Farm", "Animals"]);
    expect(tabs[0]).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText(`Joined ${dateTime(ANSWER.player.joinedAt)} · last played ${dateTime(ANSWER.player.lastPlayedAt)}`)).toBeInTheDocument();
    const panel = screen.getByRole("tabpanel");
    expect(panel).toHaveTextContent("Level 2");
    expect(panel).toHaveTextContent("Skill levels 13 of 20 for level 3");
    expect(screen.getByTestId("admin-battle")).toHaveTextContent("In a battle with Sasquatch (4/6 health, turn 2)");
    expect(screen.getByTestId("admin-blackjack")).toHaveTextContent("Blackjack hand open: 10♥ 6♣ (16) vs the dealer's K♠ 🂠 (10)");
    expect(screen.getByTestId("admin-letters")).toHaveTextContent("2 letters waiting");
  });

  it("Skills, Farm and Animals, read-only", async () => {
    serve(ANSWER);
    render(<AdminPlayerScreen id="farm-pal" />);
    await userEvent.click(await screen.findByRole("tab", { name: "Skills" }));
    expect(within(screen.getByRole("list", { name: "Their skills" })).getAllByRole("listitem").map((l) => l.textContent)).toEqual([
      "Fishing · Level 14/10 XP · 50%",
      "Mining · Level 412/40 XP · 53%",
    ]);
    await userEvent.click(screen.getByRole("tab", { name: "Farm" }));
    expect(within(screen.getByRole("region", { name: "Plot 1" })).getAllByRole("listitem").map((l) => l.textContent)).toEqual([
      "1: Strawberry, gave a fruit today",
      "2: Strawberry, watered today",
      "3: Strawberry, thirsty",
      "4: empty",
    ]);
    await userEvent.click(screen.getByRole("tab", { name: "Animals" }));
    expect(screen.getByRole("region", { name: "Barn 1" })).toHaveTextContent("Barn 1 · trough full");
    expect(screen.getByRole("region", { name: "Barn 1" })).toHaveTextContent("Bessie: fed, not milked today");
    expect(screen.getByRole("region", { name: "Barn 1" })).toHaveTextContent("Stall 2: empty");
    expect(screen.getByRole("region", { name: "Coop 1" })).toHaveTextContent("Coop 1 · trough empty");
    expect(screen.getByRole("region", { name: "Coop 1" })).toHaveTextContent("Peep: not fed, gathered today");
    expect(screen.getByRole("region", { name: "Kennel 1 · trough full" })).toHaveTextContent("Biscuit (Black and tan): fed, been on today's adventure");
    expect(screen.getByRole("region", { name: "Kennel 1 · trough full" })).toHaveTextContent("Spot 2: empty");
    expect(screen.queryByRole("button", { name: /Add|Remove/ })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("tab", { name: "Bag" }));
    expect(within(screen.getByRole("list", { name: "Their items" })).getByRole("button", { name: "Peachies, 12" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add an item" })).toBeInTheDocument();
  });

  it("quiet days: no battle, hand or letters; empty farm and animals; one letter", async () => {
    serve({ ...ANSWER, details: { ...DETAILS, battle: null, blackjack: null, letters: 1, plots: [], barns: [], coops: [], kennels: [], dogs: [] } });
    render(<AdminPlayerScreen id="farm-pal" />);
    expect(await screen.findByTestId("admin-battle")).toHaveTextContent("Not in a battle");
    expect(screen.getByTestId("admin-blackjack")).toHaveTextContent("No Blackjack hand open");
    expect(screen.getByTestId("admin-letters")).toHaveTextContent("1 letter waiting");
    await userEvent.click(screen.getByRole("tab", { name: "Farm" }));
    expect(screen.getByText("No plots.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("tab", { name: "Animals" }));
    expect(screen.getByText("No barns, coops or kennels yet.")).toBeInTheDocument();
  });

  it("no character: no tabs, the Bag as before", async () => {
    serve({ ...ANSWER, details: null });
    render(<AdminPlayerScreen id="farm-pal" />);
    await waitFor(() => expect(screen.getByRole("list", { name: "Their items" })).toBeInTheDocument());
    expect(screen.queryByRole("tablist")).not.toBeInTheDocument();
  });
});

describe("ADMIN-2: the admin icon", () => {
  it("Admin has its own picture", () => {
    expect(PAGES.admin.iconSrc).toBe("/icons/menu-admin.png");
  });
});
