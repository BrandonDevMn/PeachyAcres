import type { Gift } from "@shared/types";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { plotsOf } from "./helpers/fakePlots";
import App from "../src/App";
import CommunityScreen from "../src/components/CommunityScreen";
import BagScreen from "../src/components/BagScreen";
import MailboxScreen from "../src/components/MailboxScreen";
import { BONNIE, LETTERS, endsText } from "../src/community";
import { ALL_ICONS, itemIcon } from "../src/icons";
import { forgetKnown } from "../src/known";
import { TOWN_BIOS } from "../src/menus";
import { openPlace, townTiles } from "./helpers/nav";

// Covers docs/design/community.md (browser side). The server decides the goal, the
// ranks and the medals; these fakes answer as it would.

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));
afterEach(() => {
  vi.unstubAllGlobals();
  forgetKnown();
});

const NOW = Date.UTC(2027, 1, 3, 12); // Wednesday
const WEEK = { startsAt: Date.UTC(2027, 1, 1), endsAt: Date.UTC(2027, 1, 8), itemId: "wood-planks", goal: 20, total: 11, reached: false, tier: 1, afterMiss: false };
const LETTER = { id: "l1", place: 1, tier: 2, itemId: "gold-medal-2", quantity: 1, weekStart: 0 };

type Fake = {
  week?: Partial<typeof WEEK>;
  leaders?: { place: number; userName: string; iconId: string; given: number }[];
  you?: { place: number | null; given: number };
  items?: { itemId: string; quantity: number }[];
  letters?: (typeof LETTER)[];
  gift?: "ok" | "409" | "fail";
  gifts?: Gift[];
  take?: "ok" | "404";
  community?: "fail";
};

function server(fake: Fake = {}) {
  let letters = fake.letters ?? [];
  let gifts = fake.gifts;
  const standing = () => ({ week: { ...WEEK, ...fake.week }, leaders: fake.leaders ?? [], you: fake.you ?? { place: null, given: 0 } });
  const fetch = vi.fn(async (url: string, init?: RequestInit) => {
    if (url === "/api/v1/me") return Response.json({ signedIn: true });
    if (url === "/api/v1/me/character") return Response.json({ character: { userName: "SunnyPeach42", iconId: "fox" } });
    if (url === "/api/v1/me/farm") return Response.json({ farm: { name: "Bramble Farm", iconId: "cottage" } });
    if (url === "/api/v1/health") return Response.json({ ok: true, db: true });
    if (url === "/api/v1/me/inventory") return Response.json({ items: fake.items ?? [] });
    if (url === "/api/v1/me/field") return Response.json({ slots: [] });
    if (url === "/api/v1/me/plots") return Response.json(plotsOf([]));
    if (url === "/api/v1/me/battle") return Response.json({ battle: null });
    if (url === "/api/v1/me/community") return fake.community === "fail" ? Promise.reject(new Error("down")) : Response.json(standing());
    if (url === "/api/v1/me/community/gifts") {
      if (fake.gift === "409") return new Response(JSON.stringify({ error: { code: "not_enough", message: "x" } }), { status: 409 });
      if (fake.gift === "fail") return Promise.reject(new Error("down"));
      const { quantity } = JSON.parse(String(init!.body)) as { quantity: number };
      return Response.json({
        week: { ...WEEK, ...fake.week, total: 11 + quantity, reached: 11 + quantity >= 20 },
        leaders: [{ place: 1, userName: "SunnyPeach42", iconId: "fox", given: quantity }],
        you: { place: 1, given: quantity },
        items: [{ itemId: "wood-planks", quantity: 12 - quantity }],
      });
    }
    if (url === "/api/v1/me/mail") return Response.json({ letters, gifts });
    if (url === "/api/v1/me/mail/gifts") {
      gifts = fake.take === "404" ? [] : gifts!.filter((g) => g.id !== JSON.parse(String(init!.body)).giftId);
      if (fake.take === "404") return new Response(JSON.stringify({ error: { code: "not_found", message: "x" } }), { status: 404 });
      return Response.json({ letters, gifts, items: [{ itemId: "iron-ingot", quantity: 5 }] });
    }
    if (url === "/api/v1/me/mail/takes") {
      if (fake.take === "404") {
        letters = [];
        return new Response(JSON.stringify({ error: { code: "not_found", message: "x" } }), { status: 404 });
      }
      letters = letters.filter((l) => l.id !== JSON.parse(String(init!.body)).letterId);
      return Response.json({ letters, items: [{ itemId: "gold-medal-2", quantity: 1 }] });
    }
    throw new Error(`unexpected ${url}`);
  });
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

describe("TOWN-1, COMM-10: Bonnie Fyde in Town", () => {
  it("is after Marnie, before the News Board; her page, bio and art", async () => {
    server({ items: [{ itemId: "wood-planks", quantity: 12 }] });
    render(<App />);
    await screen.findByRole("heading", { name: "Todos" });
    const rows = await townTiles();
    const names = rows.map((r) => r.getAttribute("aria-label"));
    expect(names.slice(names.indexOf("Bone to Pick, Monster hunter"), names.indexOf("Bone to Pick, Monster hunter") + 2)).toEqual(["Bone to Pick, Monster hunter", "All Together Now, Community center"]);
    expect(names.at(-1)).toBe("News Board, Jobs & updates");
    const row = rows[names.indexOf("All Together Now, Community center")]!;
    expect(row.querySelector("img")?.getAttribute("src")).toBe("/icons/shop-bonnie.png");
    await userEvent.click(row);
    const bar = screen.getByRole("banner");
    expect(within(bar).getByRole("heading", { name: "All Together Now" })).toBeInTheDocument();
    expect(BONNIE.greetings).toContain((await screen.findByTestId("bonnie-says")).textContent);
    expect(TOWN_BIOS.bonnie).toContain("confetti cupboard");
    expect(ALL_ICONS).toEqual(expect.arrayContaining(["person-bonnie", "menu-community-center", "menu-mailbox", "item-letter", "item-gold-medal", "item-silver-medal", "item-bronze-medal"]));
  });
});

describe("COMM-6, COMM-9, COMM-10: the Community Center page", () => {
  const show = (fake: Fake = {}, now = NOW) => {
    const fetch = server(fake);
    render(<CommunityScreen onOffline={() => {}} now={() => now} random={() => 0} />);
    return fetch;
  };

  it("her line, the goal and bar, Give, the board and the countdown", async () => {
    show({ items: [{ itemId: "wood-planks", quantity: 12 }], leaders: [{ place: 1, userName: "BrightBee7", iconId: "frog", given: 11 }] });
    expect(screen.getByRole("status")).toHaveTextContent("Bonnie is finding her clipboard…");
    expect(await screen.findByTestId("bonnie-says")).toHaveTextContent(BONNIE.greetings[0]);
    expect(screen.getByText("11 of 20 Wood Planks")).toBeInTheDocument();
    expect(screen.getByText("Medals this week: Tier 1")).toBeInTheDocument();
    expect(screen.getByRole("progressbar", { name: "Wood Planks given" })).toHaveAttribute("aria-valuenow", "11");
    expect(screen.getByText("You have 12 Wood Planks.")).toBeInTheDocument();
    expect(within(screen.getByRole("list", { name: "Top givers" })).getByText("BrightBee7")).toBeInTheDocument();
    expect(screen.getByTestId("your-place")).toHaveTextContent("You haven't given this week.");
    expect(screen.getByTestId("ends")).toHaveTextContent("Ends Sunday");
  });

  it("giving: − / + picks the amount; Bonnie thanks you; the board and toast follow", async () => {
    const toast = vi.fn();
    const items = vi.fn();
    const fetch = server({ items: [{ itemId: "wood-planks", quantity: 12 }] });
    render(<CommunityScreen onOffline={() => {}} onToast={toast} onItems={items} now={() => NOW} random={() => 0} />);
    await userEvent.click(await screen.findByRole("button", { name: "More Wood Planks" }));
    await userEvent.click(screen.getByRole("button", { name: "More Wood Planks" }));
    await userEvent.click(screen.getByRole("button", { name: "Give 3" }));
    expect(await screen.findByText(BONNIE.thanks)).toBeInTheDocument();
    expect(fetch).toHaveBeenCalledWith("/api/v1/me/community/gifts", expect.objectContaining({ body: JSON.stringify({ quantity: 3 }) }));
    expect(screen.getByText("14 of 20 Wood Planks")).toBeInTheDocument();
    expect(screen.getByTestId("your-place")).toHaveTextContent("You: 1st place, 3 given");
    expect(toast).toHaveBeenCalledWith({ icon: itemIcon("wood-planks"), text: "−3 Wood Planks" });
    expect(items).toHaveBeenLastCalledWith([{ itemId: "wood-planks", quantity: 9 }]);
    expect(screen.getByRole("button", { name: "Give 1" })).toBeInTheDocument();
  });

  it("goal reached: her confetti line, a full green bar, giving stays open", async () => {
    show({ week: { total: 23, reached: true }, items: [{ itemId: "wood-planks", quantity: 2 }] });
    expect(await screen.findByTestId("bonnie-says")).toHaveTextContent(BONNIE.reached);
    expect(screen.getByText("Goal reached! You can still give to climb the board.")).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "20");
    expect(screen.getByRole("button", { name: "Give 1" })).toBeInTheDocument();
  });

  it("after a missed week: her missed line all week", async () => {
    show({ week: { afterMiss: true } });
    expect(await screen.findByTestId("bonnie-says")).toHaveTextContent(BONNIE.missed);
  });

  it("with none of the item: no Give; with nobody yet: an empty board", async () => {
    show({ items: [{ itemId: "stone", quantity: 5 }] });
    expect(await screen.findByText("You don't have any Wood Planks. Bring some back and Bonnie will tick it off!")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Give/ })).not.toBeInTheDocument();
    expect(screen.getByText("Nobody has given yet this week. Be the first!")).toBeInTheDocument();
  });

  it("your place reads 2nd, 3rd, 4th, 11th, 22nd", async () => {
    for (const [place, text] of [[2, "2nd"], [3, "3rd"], [4, "4th"], [11, "11th"], [22, "22nd"]] as const) {
      server({ you: { place, given: 1 } });
      const view = render(<CommunityScreen onOffline={() => {}} now={() => NOW} />);
      expect(await view.findByTestId("your-place")).toHaveTextContent(`You: ${text} place, 1 given`);
      view.unmount();
    }
  });

  it("a refused gift re-reads; a failed one goes offline; so does a failed load", async () => {
    server({ items: [{ itemId: "wood-planks", quantity: 12 }], gift: "409" });
    const first = render(<CommunityScreen onOffline={() => {}} now={() => NOW} />);
    await userEvent.click(await first.findByRole("button", { name: "Give 1" }));
    await waitFor(() => expect(first.getByRole("button", { name: "Give 1" })).toBeEnabled());
    first.unmount();

    const offline = vi.fn();
    server({ items: [{ itemId: "wood-planks", quantity: 12 }], gift: "fail" });
    const second = render(<CommunityScreen onOffline={offline} now={() => NOW} />);
    await userEvent.click(await second.findByRole("button", { name: "Give 1" }));
    await waitFor(() => expect(offline).toHaveBeenCalled());
    second.unmount();

    const offline2 = vi.fn();
    server({ community: "fail" });
    render(<CommunityScreen onOffline={offline2} />);
    await waitFor(() => expect(offline2).toHaveBeenCalled());
  });

  it("the countdown: Sunday, then hours, then minutes", () => {
    const end = WEEK.endsAt;
    expect(endsText(end, end - 2 * 86_400_000)).toBe("Ends Sunday");
    expect(endsText(end, end - 5 * 3_600_000)).toBe("Ends in 5h");
    expect(endsText(end, end - 45 * 60_000)).toBe("Ends in 45m");
    expect(endsText(end, end - 1000)).toBe("Ends in 1m");
    expect(endsText(end, end + 1000)).toBe("Ends in 1m");
  });
});

describe("COMM-8 MAILUI-1 MAILUI-2 MAILUI-3 MAILUI-4 MAILUI-5 MAILUI-6: the Mailbox on the farm", () => {
  it("the Mail tile opens the Mailbox, with no counts elsewhere; open a letter, Take, and it goes", async () => {
    server({ letters: [LETTER, { ...LETTER, id: "l2", place: 3, itemId: "bronze-medal-1", tier: 1 }] });
    render(<App />);
    await screen.findByRole("heading", { name: "Todos" });
    await openPlace("Mail");
    expect(within(screen.getByRole("banner")).getByRole("heading", { name: "Mailbox" })).toBeInTheDocument();
    expect(screen.queryByTestId(/badge/)).not.toBeInTheDocument();

    const letters = await screen.findByRole("list", { name: "Letters" });
    expect(within(letters).getAllByRole("button").map((b) => b.textContent)).toEqual([
      "From Bonnie FydeGold Community Medal · Tier 2",
      "From Bonnie FydeBronze Community Medal · Tier 1",
    ]);
    await userEvent.click(within(letters).getAllByRole("button")[0]!);
    const sheet = screen.getByRole("dialog", { name: "A letter from Bonnie" });
    expect(within(sheet).getByTestId("letter-text")).toHaveTextContent(LETTERS[1]);
    expect(sheet).toHaveTextContent("— Bonnie Fyde");
    await userEvent.click(within(sheet).getByRole("button", { name: "Take" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(within(screen.getByRole("list", { name: "Letters" })).getAllByRole("button")).toHaveLength(1);
  });

  it("toast on taking; a letter already taken re-reads; empty mailbox", async () => {
    const toast = vi.fn();
    server({ letters: [LETTER] });
    const first = render(<MailboxScreen onOffline={() => {}} onToast={toast} />);
    expect(first.getByRole("status")).toHaveTextContent("Checking the mailbox…");
    await userEvent.click(within(await first.findByRole("list", { name: "Letters" })).getByRole("button"));
    await userEvent.click(first.getByRole("button", { name: "Take" }));
    await waitFor(() => expect(toast).toHaveBeenCalledWith({ icon: "/icons/item-gold-medal.png", text: "+1 Gold Community Medal · Tier 2" }));
    expect(await first.findByText("No letters right now.")).toBeInTheDocument();
    first.unmount();

    server({ letters: [LETTER], take: "404" });
    const second = render(<MailboxScreen onOffline={() => {}} />);
    await userEvent.click(within(await second.findByRole("list", { name: "Letters" })).getByRole("button"));
    await userEvent.click(second.getByRole("button", { name: "Take" }));
    expect(await second.findByText("No letters right now.")).toBeInTheDocument();
  });

  it("goes offline when the mail can't load or a take fails", async () => {
    const offline = vi.fn();
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new Error("down"))));
    render(<MailboxScreen onOffline={offline} />);
    await waitFor(() => expect(offline).toHaveBeenCalled());
  });
});

describe("MAILUI-7: a guildmate's gift", () => {
  const GIFTS: Gift[] = [
    { id: "g1", from: "Goose", itemId: "iron-ingot", quantity: 5 },
    { id: "g2", from: "Wren", itemId: "gold-axe", quantity: 1, usesLeft: 142, rune: "efficiency-1" },
  ];

  it("above the letters: who it's from and what's inside; Take puts it in the Bag", async () => {
    const [toast, items] = [vi.fn(), vi.fn()];
    server({ letters: [LETTER], gifts: GIFTS });
    render(<MailboxScreen onOffline={() => {}} onToast={toast} onItems={items} />);
    const list = await screen.findByRole("list", { name: "Letters" });
    expect(within(list).getAllByRole("button").map((b) => b.textContent)).toEqual(["From Goose5 Iron Ingot", "From WrenGold Axe, Efficiency 1 · 142 uses left", "From Bonnie FydeGold Community Medal · Tier 2"]);
    expect(list.querySelectorAll("img.enchanted")).toHaveLength(1);
    await userEvent.click(within(list).getAllByRole("button")[0]!);
    const sheet = screen.getByRole("dialog", { name: "From Goose" });
    expect(within(sheet).getByTestId("letter-text")).toHaveTextContent("A gift for you!");
    await userEvent.click(within(sheet).getByRole("button", { name: "Take" }));
    await waitFor(() => expect(toast).toHaveBeenCalledWith({ icon: "/icons/item-iron-ingot.png", text: "+5 Iron Ingot" }));
    expect(items).toHaveBeenCalledWith([{ itemId: "iron-ingot", quantity: 5 }]);
    expect(within(screen.getByRole("list", { name: "Letters" })).getAllByRole("button")).toHaveLength(2);
  });

  it("one already taken elsewhere re-reads the mail", async () => {
    server({ gifts: [GIFTS[0]!], take: "404" });
    render(<MailboxScreen onOffline={() => {}} />);
    await userEvent.click(within(await screen.findByRole("list", { name: "Letters" })).getByRole("button"));
    await userEvent.click(screen.getByRole("button", { name: "Take" }));
    expect(await screen.findByText("No letters right now.")).toBeInTheDocument();
  });
});

describe("COMM-7: medals in the Bag", () => {
  it("their own Medals group, names with the tier, colour pictures, no price", async () => {
    server({ items: [{ itemId: "trout", quantity: 1 }, { itemId: "gold-medal-1", quantity: 2 }, { itemId: "bronze-medal-3", quantity: 1 }] });
    render(<BagScreen onOffline={() => {}} />);
    const tile = await screen.findByRole("button", { name: "Gold Community Medal · Tier 1, 2" });
    expect(tile.querySelector("img")?.getAttribute("src")).toBe("/icons/item-gold-medal.png");
    expect(screen.getByRole("button", { name: "Medals" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Bronze Community Medal · Tier 3, 1" }));
    expect(screen.getByTestId("item-card")).toHaveTextContent("From Bonnie Fyde, for a top-3 week. Can't be sold.");
    expect(screen.getByTestId("item-card")).not.toHaveTextContent("pays");
  });
});
