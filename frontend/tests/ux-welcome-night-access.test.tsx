import { readFileSync } from "node:fs";
import path from "node:path";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { plotsOf } from "./helpers/fakePlots";
import App, { NIGHT_MS, sleepNotes } from "../src/App";
import { countsOf } from "../src/home";
import CharacterScreen from "../src/components/CharacterScreen";
import FarmScreen from "../src/components/FarmScreen";
import { Morning } from "../src/components/SleepNight";
import { dateFromDayCount } from "../src/calendar";
import type { FieldSlot } from "@shared/types";

// docs/ux/onboarding.md, docs/ux/sleep.md and DS-17.

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("ONBOARD-1: the welcome", () => {
  it("the wordmark and the welcome line above the sign-in buttons", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) =>
        url === "/api/v1/me" ? Response.json({ error: { code: "not_signed_in", message: "x" } }, { status: 401 }) : Response.json({}),
      ),
    );
    render(<App />);
    const create = await screen.findByRole("button", { name: "Create my farm" });
    expect(screen.getByTestId("wordmark")).toHaveTextContent("Peachy Acres");
    const welcome = screen.getByRole("heading", { name: "Welcome to your new farm." });
    expect(welcome.compareDocumentPosition(create)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(screen.getByRole("button", { name: "Sign in" })).toBeInTheDocument();
  });
});

describe("AC-2: setup", () => {
  function server(suggestion: string) {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ name: suggestion, userName: suggestion })),
    );
  }

  it("ONBOARD-3, ONBOARD-4, ONBOARD-5: character: Step 1 of 2, the chosen picture big, a check on its tile, the button stays on screen", async () => {
    server("CozyOtter7");
    render(<CharacterScreen onDone={() => {}} onOffline={() => {}} />);
    expect(screen.getByText("Step 1 of 2")).toBeInTheDocument();
    expect(screen.queryByTestId("chosen")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Fox" }));
    expect(screen.getByTestId("chosen")).toHaveAttribute("src", "/icons/character-fox.png");
    const fox = screen.getByRole("button", { name: "Fox" });
    expect(within(fox).getByTestId("chosen-check")).toBeInTheDocument();
    expect(screen.getAllByTestId("chosen-check")).toHaveLength(1);
    expect(fox).toHaveAttribute("aria-pressed", "true");
    const action = screen.getByTestId("setup-action");
    expect(action.className).toContain("sticky");
    expect(action.className).toContain("bottom-[calc(-1*(env(safe-area-inset-bottom)+1rem))]"); // flush with the screen's bottom
    expect(within(action).getByRole("button", { name: "Start farming" })).toBeInTheDocument();
  });

  it("ONBOARD-3, ONBOARD-4, ONBOARD-5: farm: Step 2 of 2, the chosen farm and its look's name, the check, Move in stays on screen", async () => {
    server("Juniper Ranch");
    render(<FarmScreen onDone={() => {}} onOffline={() => {}} />);
    expect(screen.getByText("Step 2 of 2")).toBeInTheDocument();
    const tiles = within(screen.getByRole("list", { name: "Pick your farm" })).getAllByRole("button");
    await userEvent.click(tiles[1]!);
    const chosen = screen.getByTestId("chosen");
    expect(chosen.querySelector("img")?.getAttribute("src")).toMatch(/^\/icons\/farm-/);
    expect(chosen.textContent).toBe(tiles[1]!.textContent?.replace("✓", ""));
    expect(within(tiles[1]!).getByTestId("chosen-check")).toBeInTheDocument();
    expect(within(screen.getByTestId("setup-action")).getByRole("button", { name: "Move in" })).toBeInTheDocument();
  });
});

const growing = (slot: number, over: Partial<FieldSlot> = {}): FieldSlot => ({ slot, crop: "strawberry", wateredDays: 3, wateredToday: false, ripe: false, ...over });

describe("SLEEPUI-1: before you sleep", () => {
  it("the water line and, on day 30 only, the wither warning", () => {
    const day = (d: number) => dateFromDayCount(d - 1);
    expect(sleepNotes(null, day(5))).toEqual([]);
    expect(sleepNotes(countsOf([growing(1, { wateredToday: true })]), day(5))).toEqual([]);
    expect(sleepNotes(countsOf([growing(1), growing(2), growing(3, { ripe: true })]), day(5))).toEqual(["2 crops still need water today."]);
    expect(sleepNotes(countsOf([growing(1)]), day(30))).toEqual([
      "1 crop still needs water today.",
      "Tomorrow is a new season. Crops that aren't ripe will wither.",
    ]);
    expect(sleepNotes(countsOf([growing(1, { ripe: true })]), day(30))).toEqual([]);
  });

  it("show on the sleep sheet", async () => {
    sleepServer({ dayCount: 29, slots: [growing(1)] });
    await atFarm();
    await userEvent.click(screen.getByRole("button", { name: /Sleep/ }));
    const dialog = screen.getByRole("dialog");
    await waitFor(() => expect(within(dialog).getAllByTestId("confirm-note").map((n) => n.textContent)).toEqual([
      "1 crop still needs water today.",
      "Tomorrow is a new season. Crops that aren't ripe will wither.",
    ]));
  });
});

type Sleeper = { dayCount: number; slots: FieldSlot[]; release?: Promise<void> };

function sleepServer(start: Partial<Sleeper> = {}) {
  const s: Sleeper = { dayCount: 0, slots: [], ...start };
  const stats = { energy: { current: 100, max: 100 }, health: { current: 10, max: 10 } };
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      if (url === "/api/v1/me") return Response.json({ signedIn: true });
      if (url === "/api/v1/me/character") return Response.json({ character: { userName: "SunnyPeach42", iconId: "fox", stats, date: dateFromDayCount(s.dayCount) } });
      if (url === "/api/v1/me/farm") return Response.json({ farm: { name: "Bramble Farm", iconId: "cottage" } });
      if (url === "/api/v1/health") return Response.json({ ok: true, db: true });
      if (url === "/api/v1/me/inventory") return Response.json({ items: [] });
      if (url === "/api/v1/me/field") return Response.json({ slots: s.slots });
      if (url === "/api/v1/me/plots") return Response.json(plotsOf(s.slots));
      if (url === "/api/v1/me/sleep" && init?.method === "POST") {
        if (s.release) await s.release;
        s.dayCount++;
        return Response.json({ stats, date: dateFromDayCount(s.dayCount) });
      }
      throw new Error(`unexpected ${url}`);
    }),
  );
  return s;
}

async function atFarm() {
  render(<App />);
  await screen.findByRole("heading", { name: "Crossroads" });
  await userEvent.click(screen.getByRole("button", { name: /Go to Bramble Farm/ }));
  await screen.findByRole("list", { name: "Farm" }); // docs/design/farming.md: the field is in Plots; Sleep is here
}

describe("SLEEPUI-2: tap to wake", () => {
  it("ends the night once the server has answered, not before", async () => {
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} }));
    let release!: () => void;
    const server = sleepServer();
    await atFarm();
    server.release = new Promise((r) => (release = r));
    await userEvent.click(screen.getByRole("button", { name: /Sleep/ }));
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Sleep" }));
    const night = await screen.findByTestId("night");
    const started = Date.now();
    await userEvent.click(night);
    // The server hasn't answered: still night.
    expect(screen.getByTestId("night")).toBeInTheDocument();
    await act(async () => release());
    await screen.findByTestId("morning");
    expect(Date.now() - started).toBeLessThan(NIGHT_MS);
  });
});

describe("SLEEPUI-3: the morning", () => {
  it("an ordinary day: the date only", () => {
    render(<Morning date={dateFromDayCount(8)} onStart={() => {}} />);
    expect(screen.getByTestId("morning")).toHaveTextContent("Spring · Day 9 · Year 1");
    expect(screen.queryByTestId("new-season")).not.toBeInTheDocument();
  });

  it("a new season: its name, what is open and what grows", () => {
    render(<Morning date={dateFromDayCount(30)} onStart={() => {}} />);
    const news = screen.getByTestId("new-season");
    expect(news).toHaveTextContent("A new season: Summer!");
    expect(news).toHaveTextContent("Open now: Sizzlewater Pond, Sizzlepeak Tunnel and Sizzleleaf Forest"); // the woodland: docs/design/gathering.md
    expect(news).toHaveTextContent("Peaches grow this season.");
    expect(news).not.toHaveTextContent("A new year");
    expect(news.querySelector("img")?.getAttribute("src")).toBe("/icons/month-soomer.png");
  });

  it("Winter is frozen; Spring of a new year says so too", () => {
    const { unmount } = render(<Morning date={dateFromDayCount(90)} onStart={() => {}} />);
    expect(screen.getByTestId("new-season")).toHaveTextContent("The ground is frozen this season.");
    unmount();
    render(<Morning date={dateFromDayCount(120)} onStart={() => {}} />);
    const news = screen.getByTestId("new-season");
    expect(news).toHaveTextContent("A new year: Year 2!");
    expect(news).toHaveTextContent("A new season: Spring!");
    expect(news).toHaveTextContent("Strawberries grow this season.");
  });
});

describe("DS-17: focus you can see", () => {
  it("a terracotta outline on keyboard focus", () => {
    const css = readFileSync(path.resolve(import.meta.dirname, "../src/index.css"), "utf8");
    expect(css).toMatch(/:focus-visible \{\s*outline: 3px solid var\(--color-peach-600\);\s*outline-offset: 2px;/);
  });
});
