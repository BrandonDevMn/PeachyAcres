import { readFileSync } from "node:fs";
import path from "node:path";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fishingAt, miningAt } from "../src/activities";
import ActivityScreen from "../src/components/ActivityScreen";
import FieldScreen, { FARM_TINT, slotState } from "../src/components/FieldScreen";
import Toasts, { TOAST_MS } from "../src/components/Toasts";
import App from "../src/App";
import { POND } from "@shared/ponds";
import { TUNNEL } from "@shared/tunnels";
import type { FieldSlot, GameDate } from "@shared/types";
import { openPlace } from "./helpers/nav";
import { asksForEnergy } from "./helpers/energy";
import { setOn } from "../src/switches";

// Covers docs/ux/action-screens.md and docs/ux/farm.md. docs/design/farming.md's own farming rules are in
// farming.test.tsx; the cast and swing frames in action-animations.test.tsx.

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const stats = (energy: number) => ({ energy: { current: energy, max: 1000 }, health: { current: 10, max: 10 } });
type Item = { itemId: string; quantity: number };

function reduceMotion(on: boolean) {
  setOn("calm", on);
}

function activityServer(items: Item[], find: Item | null = { itemId: "trout", quantity: 1 }) {
  const fetchMock = vi.fn(async (url: string) => {
    if (url === "/api/v1/me/inventory") return Response.json({ items });
    if (url === "/api/v1/me/fishing/casts" || url === "/api/v1/me/mining/swings") return Response.json({ catch: find, find, stats: stats(90) });
    throw new Error(`unexpected ${url}`);
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

const POLE = { itemId: "fishing-pole", quantity: 1 };
const castButton = () => screen.getByRole("button", { name: /Cast your line|Casting/ });

function pond(energy = 1000, extra: { onGo?: (p: string) => void } = {}) {
  render(<ActivityScreen activity={fishingAt(POND)} stats={stats(energy)} onStats={() => {}} onRefresh={() => {}} onOffline={() => {}} {...extra} />);
}

describe("ACT-1, DS-9: the tool swings in the button", () => {
  it("while a go is under way, and rests after", async () => {
    reduceMotion(false);
    activityServer([POLE]);
    pond();
    await waitFor(() => expect(castButton()).toBeEnabled());
    await userEvent.click(castButton());
    await waitFor(() => expect(within(castButton()).getByTestId("swing")).toHaveAttribute("data-frame", "3"));
    await waitFor(() => expect(screen.getByTestId("latest-find")).toHaveAttribute("data-found", "true"), { timeout: 3000 });
    // The rest comes a render after the find: on a busy machine the two can be seen apart.
    await waitFor(() => expect(within(castButton()).getByTestId("swing")).toHaveAttribute("data-frame", "1"));
  });
});

describe("ACT-4: what a go found", () => {
  it("the glow is off with Reduce Motion", () => {
    const css = readFileSync(path.resolve(import.meta.dirname, "../src/index.css"), "utf8");
    const calm = css.slice(css.indexOf("html.calm {"));
    expect(css).toMatch(/\.find-glow \{ animation: find-glow 0\.6s ease-out 1; \}/);
    expect(calm).toMatch(/\.find-glow,[^}]*animation: none;/);
  });
});

describe("ACT-5: what you carry", () => {
  it("the tool and the bag count, which counts up after a find", async () => {
    reduceMotion(true);
    activityServer([POLE, { itemId: "trout", quantity: 2 }, { itemId: "bloom-bass", quantity: 1 }, { itemId: "stone", quantity: 9 }]);
    pond();
    const carry = screen.getByTestId("carry");
    await waitFor(() => expect(carry).toHaveTextContent("Tool: Wooden Fishing pole"));
    expect(carry).toHaveTextContent("In your bag: 3 fish");
    await userEvent.click(castButton());
    await waitFor(() => expect(carry).toHaveTextContent("In your bag: 4 fish"));
  });

  it("a first catch of a new kind joins the bag; mining counts stone, ores and jewels", async () => {
    reduceMotion(true);
    activityServer([{ itemId: "pickaxe", quantity: 1 }], { itemId: "stone", quantity: 1 });
    render(<ActivityScreen activity={miningAt(TUNNEL)} stats={stats(100)} onStats={() => {}} onRefresh={() => {}} onOffline={() => {}} />);
    const carry = screen.getByTestId("carry");
    await waitFor(() => expect(carry).toHaveTextContent("Tool: Wooden Pickaxe"));
    expect(carry).toHaveTextContent("In your bag: 0 stone, ores and jewels");
    await userEvent.click(screen.getByRole("button", { name: /Swing your pickaxe/ }));
    await waitFor(() => expect(carry).toHaveTextContent("In your bag: 1 stone, ores and jewels"));
  });

  it("shows Tool: none without one", async () => {
    activityServer([]);
    pond();
    await waitFor(() => expect(screen.getByTestId("carry")).toHaveTextContent("Tool: none"));
  });
});

describe("GATHER-8, ACT-2, ACT-4, ACT-5, ACT-6: with a better tool", () => {
  it("shows the best one and its cost, and counts a bigger find", async () => {
    reduceMotion(true);
    activityServer([POLE, { itemId: "iron-fishing-pole", quantity: 1 }], { itemId: "trout", quantity: 3 });
    pond(50);
    const carry = screen.getByTestId("carry");
    await waitFor(() => expect(carry).toHaveTextContent("Tool: Iron Fishing pole"));
    expect(castButton()).toHaveTextContent("50 energy");
    await waitFor(() => expect(castButton()).toBeEnabled()); // 50 energy is enough
    await userEvent.click(screen.getByRole("button", { name: /Iron Fishing pole/ }));
    const rows = within(screen.getByRole("dialog", { name: "Your tools" })).getAllByRole("listitem");
    expect(rows.map((r) => r.textContent)).toEqual(["Iron Fishing pole250 of 250 uses leftIn use", "Wooden Fishing pole100 of 100 uses left"]);
    await userEvent.click(screen.getByRole("button", { name: "Close tool picker" }));
    await userEvent.click(castButton());
    expect(await screen.findByText(/You caught 3 Trout!$/)).toBeInTheDocument();
    expect(carry).toHaveTextContent("In your bag: 3 fish");
  });

  it("too tired only below the tool's own cost", async () => {
    activityServer([{ itemId: "diamond-fishing-pole", quantity: 1 }]);
    pond(3);
    await waitFor(() => expect(screen.getByTestId("carry")).toHaveTextContent("Tool: Diamond Fishing pole"));
    await asksForEnergy(castButton(), 40);
  });
});

describe("ACT-2: repeatable activity actions", () => {
  it("keeps its size in every state and shows the energy cost", async () => {
    reduceMotion(true);
    activityServer([POLE]);
    pond(64);
    expect(castButton().className).toContain("min-h-16");
    expect(castButton()).toHaveTextContent("60 energy");
    expect(screen.queryByText(/casts left today/)).not.toBeInTheDocument();
    await waitFor(() => expect(castButton()).toBeEnabled());
    await userEvent.click(castButton());
    expect(castButton()).toHaveTextContent("Casting…");
    expect(castButton().className).toContain("min-h-16");
    await screen.findByTestId("latest-find");
  });

  it("mining uses energy as its only limit", () => {
    activityServer([]);
    render(<ActivityScreen activity={miningAt(TUNNEL)} stats={stats(25)} onStats={() => {}} onRefresh={() => {}} onOffline={() => {}} />);
    expect(screen.queryByText(/swings left today/)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Swing your pickaxe/ })).toHaveTextContent("60 energy");
  });
});

describe("DS-14: what to do when you can't", () => {
  it("ACT-6, DS-20: out of energy: Cast and Auto open the pop-up", async () => {
    activityServer([POLE]);
    pond(50);
    await asksForEnergy(castButton(), 60);
    await asksForEnergy(screen.getByRole("button", { name: "Auto" }), 60);
  });

  it("no tool: Visit Gill (and Visit Rocky for a pickaxe)", async () => {
    activityServer([]);
    const onGo = vi.fn();
    pond(100, { onGo });
    expect(await screen.findByText("You need a fishing pole. Gill Netter gives your first one free.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Visit Gill" }));
    expect(onGo).toHaveBeenCalledWith("gill");
    expect(miningAt(TUNNEL).giver).toEqual({ page: "rocky", label: "Visit Rocky" });
  });

  it("in the game, the help button goes there", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url === "/api/v1/me") return Response.json({ signedIn: true });
        if (url === "/api/v1/me/character") return Response.json({ character: { userName: "SunnyPeach42", iconId: "fox", stats: stats(100) } });
        if (url === "/api/v1/me/farm") return Response.json({ farm: { name: "Bramble Farm", iconId: "cottage" } });
        if (url === "/api/v1/health") return Response.json({ ok: true, db: true });
        if (url === "/api/v1/me/inventory") return Response.json({ items: [] });
        if (url === "/api/v1/me/field") return Response.json({ slots: [] });
        if (url === "/api/v1/me/gill") return Response.json({ prices: [], stock: [{ itemId: "fishing-pole", price: 0 }] });
        throw new Error(`unexpected ${url}`);
      }),
    );
    render(<App />);
    await screen.findByRole("heading", { name: "Todos" });
    await openPlace("Fishing");
    await userEvent.click(await screen.findByRole("button", { name: "Visit Gill" }));
    expect(within(screen.getByRole("banner")).getByRole("heading", { name: "Off the Hook" })).toBeInTheDocument();
  });
});

// ---- Farming ----

const SPRONG: GameDate = { dayCount: 3, year: 1, month: "sprong", day: 4 };
const WINTURR: GameDate = { dayCount: 95, year: 1, month: "winturr", day: 6 };
const empty = (slot: number): FieldSlot => ({ slot, crop: null, wateredDays: 0, wateredToday: false, ripe: false });
const growing = (slot: number, over: Partial<FieldSlot> = {}): FieldSlot => ({ slot, crop: "strawberry", wateredDays: 4, wateredToday: false, ripe: false, ...over });
const tenWith = (...s: FieldSlot[]) => Array.from({ length: 10 }, (_, i) => s.find((x) => x.slot === i + 1) ?? empty(i + 1));

function fieldServer(slots: FieldSlot[], items: Item[] | "fail" = [{ itemId: "strawberry-seeds", quantity: 2 }]) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      if (url === "/api/v1/me/field") return Response.json({ slots });
      if (url === "/api/v1/me/inventory") return items === "fail" ? new Response("", { status: 500 }) : Response.json({ items });
      throw new Error(`unexpected ${url}`);
    }),
  );
}

function farm(slots: FieldSlot[], { date = SPRONG, iconId = "cottage", items }: { date?: GameDate; iconId?: string; items?: Item[] | "fail" } = {}) {
  fieldServer(slots, items);
  const onGo = vi.fn();
  render(<FieldScreen date={date} farm={{ name: "Bramble Farm", iconId }} onStats={() => {}} onOffline={() => {}} onGo={onGo} />);
  return { onGo };
}

const slotButton = async (n: number) => within(await screen.findByRole("list", { name: "Field" })).getAllByRole("button")[n - 1]!;

describe("FARMUI-1: the farm banner", () => {
  it.each(Object.entries(FARM_TINT))("%s has its own tint and picture", async (iconId, tint) => {
    farm(tenWith(), { iconId });
    const banner = screen.getByTestId("farm-banner");
    expect(banner.className).toContain(tint);
    expect(banner.querySelector("img")?.getAttribute("src")).toBe(`/icons/farm-${iconId}.png`);
    expect(within(banner).getByRole("heading", { name: "Plant Strawberries and Thistles in Spring" })).toBeInTheDocument();
    await screen.findByRole("list", { name: "Field" });
  });

  it("an unknown look falls back to the cottage tint", async () => {
    farm(tenWith(), { iconId: "castle" });
    expect(screen.getByTestId("farm-banner").className).toContain(FARM_TINT.cottage!);
    await screen.findByRole("list", { name: "Field" });
  });

  it("without a farm it still shows the season", async () => {
    fieldServer(tenWith());
    render(<FieldScreen date={undefined} onStats={() => {}} onOffline={() => {}} />);
    expect(screen.getByTestId("farm-banner").querySelector("img")).toBeNull();
    expect(screen.getByRole("heading", { name: "Plant Strawberries and Thistles in Spring" })).toBeInTheDocument();
    await screen.findByRole("list", { name: "Field" });
  });
});

describe("FARMUI-3: each slot's state", () => {
  it("DS-18: has a badge and a label; one that gave a fruit today has a gold ring", async () => {
    farm(tenWith(growing(2), growing(3, { wateredToday: true }), growing(4, { wateredToday: true, sprouted: true, fruited: true })));
    const states = within(await screen.findByRole("list", { name: "Field" }))
      .getAllByRole("button")
      .slice(0, 4)
      .map((b) => [b.dataset.state, within(b).queryByTestId("badge")?.textContent ?? null]);
    expect(states).toEqual([
      ["empty", null],
      ["thirsty", "💧"],
      ["watered", "✓"],
      ["fruited", "★"],
    ]);
    expect((await slotButton(4)).className).toContain("ring-[#e0b23a]");
  });

  it("Winter slots are frosted, with a snowflake", async () => {
    farm(tenWith(), { date: WINTURR });
    const first = await slotButton(1);
    expect(first.dataset.state).toBe("frozen");
    expect(first).toHaveAccessibleName("Slot 1: empty, no planting in Winter");
    expect(within(first).getByTestId("badge")).toHaveTextContent("❄");
    expect(slotState(empty(1), true)).toBe("frozen");
    expect(slotState(growing(1), true)).toBe("thirsty");
  });
});

describe("FARMUI-4: the slot's sheet", () => {
  it("FARMUI-13: empty asks which seed, with how many you have", async () => {
    farm(tenWith());
    await userEvent.click(await slotButton(1));
    const sheet = screen.getByRole("dialog", { name: "What do you want to plant?" });
    expect(within(sheet).getByRole("button", { name: "Strawberries, 6 energy · You have 2" })).toBeEnabled();
    expect(within(sheet).getByRole("button", { name: "Thistles, You need Thistle seeds." })).toBeDisabled();
  });

  it("no seeds: Buy seeds from Petunia goes there", async () => {
    const { onGo } = farm(tenWith(), { items: [] });
    await userEvent.click(await slotButton(1));
    const sheet = screen.getByRole("dialog");
    await waitFor(() => expect(sheet).toHaveTextContent("You need Strawberry seeds."));
    await userEvent.click(within(sheet).getByRole("button", { name: "Buy seeds from Petunia" }));
    expect(onGo).toHaveBeenCalledWith("petunia");
  });

  it("the backpack unreadable: Plant without a count", async () => {
    farm(tenWith(), { items: "fail" });
    await userEvent.click(await slotButton(1));
    const sheet = screen.getByRole("dialog");
    expect(sheet).not.toHaveTextContent("You have");
    expect(within(sheet).getByRole("button", { name: "Strawberries" })).toBeEnabled();
    expect(within(sheet).getByRole("button", { name: "Thistles" })).toBeEnabled();
  });

  it("a sprout: the days so far and Water; a watered plant: come back tomorrow", async () => {
    farm(tenWith(growing(1, { wateredDays: 1 }), growing(2, { wateredToday: true, wateredDays: 3, sprouted: true })));
    await userEvent.click(await slotButton(1));
    let sheet = screen.getByRole("dialog", { name: "Strawberry" });
    expect(within(sheet).getByRole("progressbar", { name: "Days watered" })).toHaveAttribute("aria-valuenow", "1");
    expect(sheet).toHaveTextContent("Sprouting: 1 of 3 days watered");
    expect(within(sheet).getByRole("button", { name: "Water (6 energy)" })).toBeInTheDocument();
    await userEvent.click(within(sheet).getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await userEvent.click(await slotButton(2));
    sheet = screen.getByRole("dialog", { name: "Strawberry" });
    expect(sheet).toHaveTextContent("Watered today. Come back tomorrow.");
    expect(within(sheet).queryByRole("button", { name: /Water/ })).not.toBeInTheDocument();
  });

  it("FARM-8: a grown plant says whether today's watering may bring a fruit", async () => {
    farm(tenWith(growing(1, { sprouted: true, mayBear: true }), growing(2, { sprouted: true }), growing(3, { sprouted: true, wateredToday: true, fruited: true })));
    for (const [n, says] of [[1, "It may have a fruit for you today."], [2, "Water it today and tomorrow, and it may have a fruit for you."], [3, "It gave you a fruit today. Come back tomorrow."]] as const) {
      await userEvent.click(await slotButton(n));
      const sheet = screen.getByRole("dialog", { name: "Strawberry" });
      expect(sheet).toHaveTextContent(says);
      expect(within(sheet).queryByRole("progressbar")).not.toBeInTheDocument();
      await userEvent.click(within(sheet).getByRole("button", { name: "Close" }));
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    }
  });

  it("Winter: no planting until Spring, with fishing and mining", async () => {
    const { onGo } = farm(tenWith(), { date: WINTURR });
    await userEvent.click(await slotButton(3));
    let sheet = screen.getByRole("dialog", { name: "Slot 3 is empty" });
    expect(sheet).toHaveTextContent("Nothing can be planted until Spring.");
    await userEvent.click(within(sheet).getByRole("button", { name: "Go fishing" }));
    expect(onGo).toHaveBeenLastCalledWith("pond"); // docs/ux/app-shell.md: straight to the pond
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await userEvent.click(await slotButton(3));
    sheet = screen.getByRole("dialog");
    await userEvent.click(within(sheet).getByRole("button", { name: "Go mining" }));
    expect(onGo).toHaveBeenLastCalledWith("tunnel");
  });
});

describe("DS-11, DS-12: toasts", () => {
  it("show one note, read politely, for about 2 seconds", () => {
    vi.useFakeTimers();
    const onDone = vi.fn();
    const { rerender } = render(<Toasts toast={{ id: 1, icon: "/icons/item-trout.png", text: "+1 Trout" }} onDone={onDone} />);
    expect(screen.getByTestId("toasts")).toHaveAttribute("aria-live", "polite");
    expect(screen.getByTestId("toast")).toHaveTextContent("+1 Trout");
    expect(screen.getByTestId("toast").querySelector("img")?.getAttribute("src")).toBe("/icons/item-trout.png");
    act(() => vi.advanceTimersByTime(TOAST_MS));
    expect(onDone).toHaveBeenCalledTimes(1);
    rerender(<Toasts toast={null} onDone={onDone} />);
    expect(screen.queryByTestId("toast")).not.toBeInTheDocument();
  });

  it("rise in, or only fade with Reduce Motion", () => {
    const css = readFileSync(path.resolve(import.meta.dirname, "../src/index.css"), "utf8");
    const calm = css.slice(css.indexOf("html.calm {"));
    expect(css).toMatch(/\.toast-in \{ animation: toast-rise 2s/);
    expect(calm).toMatch(/\.toast-in \{\s*animation: toast-fade 2s/);
  });

  it("ACT-4: a catch in the game is said in the page, with no toast", async () => {
    reduceMotion(true);
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url === "/api/v1/me") return Response.json({ signedIn: true });
        if (url === "/api/v1/me/character") return Response.json({ character: { userName: "SunnyPeach42", iconId: "fox", stats: stats(100) } });
        if (url === "/api/v1/me/farm") return Response.json({ farm: { name: "Bramble Farm", iconId: "cottage" } });
        if (url === "/api/v1/health") return Response.json({ ok: true, db: true });
        if (url === "/api/v1/me/inventory") return Response.json({ items: [POLE] });
        if (url === "/api/v1/me/field") return Response.json({ slots: [] });
        if (url === "/api/v1/me/fishing/casts") return Response.json({ catch: { itemId: "trout", quantity: 1 }, stats: stats(90) });
        throw new Error(`unexpected ${url}`);
      }),
    );
    render(<App />);
    await screen.findByRole("heading", { name: "Todos" });
    await openPlace("Fishing");
    await waitFor(() => expect(castButton()).toBeEnabled());
    await userEvent.click(castButton());
    expect(await screen.findByText(/You caught a Trout!$/)).toBeInTheDocument();
    expect(screen.queryByTestId("toast")).not.toBeInTheDocument();
  });
});
