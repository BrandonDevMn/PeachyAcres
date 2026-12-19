import { readFileSync } from "node:fs";
import path from "node:path";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { plotsOf } from "./helpers/fakePlots";
import App from "../src/App";
import { farmSubtitle, goldOf, todayLines, countsOf } from "../src/home";
import { TABS, TAB_ROOT, hidesTabs, tabOf } from "../src/tabs";
import { PAGES, type Page } from "../src/menus";
import type { FieldSlot } from "@shared/types";

// Covers docs/specs/031-ux-modernization.md, phase 1: AC-1 to AC-6 and AC-8. AC-7 (widths 320 to
// 430) is checked with screenshots and on the device.

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));

const empty = (slot: number): FieldSlot => ({ slot, crop: null, wateredDays: 0, wateredToday: false, ripe: false });
const growing = (slot: number, over: Partial<FieldSlot> = {}): FieldSlot => ({ slot, crop: "strawberry", wateredDays: 3, wateredToday: false, ripe: false, ...over });
const field = (...slots: FieldSlot[]) => Array.from({ length: 10 }, (_, i) => slots.find((s) => s.slot === i + 1) ?? empty(i + 1));

type Item = { itemId: string; quantity: number };

function fakeServer({ slots = field(), items = [{ itemId: "gold", quantity: 46 }] as Item[], month = "sprong" } = {}) {
  let backpack = items;
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    if (url === "/api/v1/me") return Response.json({ signedIn: true });
    if (url === "/api/v1/me/character")
      return Response.json({
        character: {
          userName: "WrenPeach4",
          iconId: "fox",
          stats: { energy: { current: 80, max: 100 }, health: { current: 10, max: 10 } },
          date: { dayCount: 0, year: 1, month, day: 1 },
        },
      });
    if (url === "/api/v1/me/farm") return Response.json({ farm: { name: "Wren Farm", iconId: "cottage" } });
    if (url === "/api/v1/health") return Response.json({ ok: true, db: true });
    if (url === "/api/v1/me/inventory") return Response.json({ items: backpack });
    if (url === "/api/v1/me/field") return Response.json({ slots });
    if (url === "/api/v1/me/plots") return Response.json(plotsOf(slots));
    if (url === "/api/v1/me/gill" && !init?.method) return Response.json({ prices: [{ itemId: "trout", price: 5 }] });
    if (url === "/api/v1/me/petunia") return Response.json({ prices: [], stock: [] });
    if (url === "/api/v1/me/gill/sales") {
      backpack = [{ itemId: "gold", quantity: 51 }];
      return Response.json({ itemId: "trout", quantity: 1, goldEarned: 5, items: backpack }, { status: 201 });
    }
    throw new Error(`unexpected ${url}`);
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => vi.unstubAllGlobals());

const bar = () => screen.getByRole("banner");
const tab = (name: string) => within(screen.getByRole("navigation", { name: "Tabs" })).getByRole("button", { name });

async function atCrossroads(opts: Parameters<typeof fakeServer>[0] = {}) {
  const fetchMock = fakeServer(opts);
  render(<App />);
  await screen.findByRole("heading", { name: "Crossroads" });
  return fetchMock;
}

describe("AC-1: the palette", () => {
  const css = readFileSync(path.resolve(import.meta.dirname, "../src/index.css"), "utf8");
  const token = (name: string) => new RegExp(`--color-${name}: (#[0-9a-f]{6});`).exec(css)![1]!;
  const luminance = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
  };
  const contrast = (a: string, b: string) => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi! + 0.05) / (lo! + 0.05);
  };

  it("uses the handoff's colours", () => {
    expect([token("cream"), token("card"), token("peach-100"), token("peach-600"), token("bark"), token("orchard")]).toEqual([
      "#fff6e9",
      "#fffdf8",
      "#f8d4b8",
      "#b64d32",
      "#493127",
      "#527a43",
    ]);
  });

  it.each([
    ["bark", "cream"],
    ["bark", "card"],
    ["bark", "peach-100"],
    ["peach-600", "cream"],
    ["peach-600", "card"],
    ["orchard", "card"],
    ["gold", "cream"],
  ])("%s text on %s passes WCAG AA for body text", (fg, bg) => {
    expect(contrast(token(fg), token(bg))).toBeGreaterThanOrEqual(4.5);
  });

  it("white text on the terracotta buttons passes too, and so does the pressed shade", () => {
    expect(contrast("#ffffff", token("peach-600"))).toBeGreaterThanOrEqual(4.5);
    expect(contrast("#ffffff", token("peach-500"))).toBeGreaterThanOrEqual(4.5);
  });

  it("the energy bar stands out from its track (3:1 for controls)", () => {
    expect(contrast(token("energy"), token("cream"))).toBeGreaterThanOrEqual(3);
  });
});

describe("AC-2: the HUD", () => {
  it("shows where you are, the date, energy and health with numbers, and Gold", async () => {
    await atCrossroads();
    expect(within(bar()).getByRole("heading", { name: "Crossroads" })).toBeInTheDocument();
    expect(within(bar()).getByTestId("game-date")).toHaveTextContent("Spring · Day 1 · Year 1");
    expect(within(bar()).getByRole("meter", { name: "Energy" })).toHaveTextContent("80/100");
    expect(within(bar()).getByRole("meter", { name: "Health" })).toHaveTextContent("10/10");
    expect(await within(bar()).findByTestId("hud-gold")).toHaveAccessibleName("46 gold");
    expect(within(bar()).getByTestId("hud-gold").querySelector("img")?.getAttribute("src")).toBe("/icons/item-gold.png");
  });

  it("the ⓘ button opens the place's pop-up", async () => {
    await atCrossroads();
    await userEvent.click(within(bar()).getByRole("button", { name: "About the Crossroads" }));
    expect(screen.getByRole("dialog", { name: "Crossroads" })).toBeInTheDocument();
  });

  it("Gold keeps up after a trade", async () => {
    fakeServer({ items: [{ itemId: "gold", quantity: 46 }, { itemId: "trout", quantity: 1 }] });
    render(<App />);
    await screen.findByRole("heading", { name: "Crossroads" });
    await userEvent.click(screen.getByRole("button", { name: "Go to Peachyville" }));
    await userEvent.click(screen.getByRole("button", { name: /Gill McReel/ }));
    await userEvent.click(await screen.findByRole("button", { name: /Sell 1/ }));
    await waitFor(() => expect(within(bar()).getByTestId("hud-gold")).toHaveAccessibleName("51 gold"));
  });

  it("no Gold shows before the backpack has loaded", async () => {
    fakeServer();
    const real = vi.mocked(fetch).getMockImplementation()!;
    vi.mocked(fetch).mockImplementation(async (url, init) =>
      url === "/api/v1/me/inventory" ? new Promise<Response>(() => {}) : real(url as string, init),
    );
    render(<App />);
    await screen.findByRole("heading", { name: "Crossroads" });
    expect(within(bar()).queryByTestId("hud-gold")).not.toBeInTheDocument();
  });
});

describe("AC-3: the tab bar", () => {
  it("has Explore, Farm, Bag and You with icons and labels; the selected one is marked", async () => {
    await atCrossroads();
    const nav = screen.getByRole("navigation", { name: "Tabs" });
    const buttons = within(nav).getAllByRole("button");
    expect(buttons.map((b) => b.textContent)).toEqual(["Explore", "Farm", "Bag", "You"]);
    expect(buttons.map((b) => b.querySelector("img")?.getAttribute("src"))).toEqual([
      "/icons/menu-crossroads.png",
      "/icons/farm-cottage.png",
      "/icons/menu-inventory.png",
      "/icons/character-fox.png",
    ]);
    expect(buttons.map((b) => b.getAttribute("aria-current"))).toEqual(["page", null, null, null]);
    for (const b of buttons) {
      expect(b.className).toContain("min-h-11");
      expect(b.className).toContain("min-w-11");
    }
    expect(nav.className).toContain("pb-[env(safe-area-inset-bottom)]");
  });

  it("each tab keeps its own page, and the selected tab again goes to its first page", async () => {
    await atCrossroads();
    await userEvent.click(screen.getByRole("button", { name: "Go to Peachyville" }));
    await userEvent.click(tab("You"));
    await userEvent.click(screen.getByRole("button", { name: /Settings/ }));
    await userEvent.click(tab("Explore"));
    expect(within(bar()).getByRole("heading", { name: "Peachyville" })).toBeInTheDocument();
    await userEvent.click(tab("You"));
    expect(within(bar()).getByRole("heading", { name: "Settings" })).toBeInTheDocument();
    await userEvent.click(tab("You"));
    expect(within(bar()).getByRole("heading", { name: "WrenPeach4" })).toBeInTheDocument();
    await userEvent.click(tab("Explore"));
    await userEvent.click(tab("Explore"));
    expect(within(bar()).getByRole("heading", { name: "Crossroads" })).toBeInTheDocument();
  });

  it("each page keeps its scroll position", async () => {
    await atCrossroads();
    const main = screen.getByRole("main");
    main.scrollTop = 120;
    main.dispatchEvent(new Event("scroll"));
    await userEvent.click(tab("You"));
    expect(main.scrollTop).toBe(0);
    await userEvent.click(tab("Explore"));
    expect(main.scrollTop).toBe(120);
  });

  it("puts every page in a tab, with the tab's first page at the top", () => {
    expect(TABS.map((t) => TAB_ROOT[t])).toEqual(["crossroads", "farm", "inventory", "player"]);
    for (const page of Object.keys(PAGES) as Page[]) {
      const parent = PAGES[page].parent;
      if (parent) expect(tabOf(parent)).toBe(tabOf(page));
      // Spec 039: a battle has no way back; it ends by winning, running or losing.
      else if (page !== "battle") expect(TAB_ROOT[tabOf(page)]).toBe(page);
    }
  });
});

describe("AC-4: back buttons in the HUD", () => {
  it("say where they go and go there, one level at a time", async () => {
    await atCrossroads();
    await userEvent.click(screen.getByRole("button", { name: "Go to Peachyville" }));
    await userEvent.click(screen.getByRole("button", { name: /Gill McReel/ }));
    const back = within(bar()).getByRole("button", { name: "Back to Peachyville" });
    expect(back).toHaveTextContent("‹Peachyville");
    expect(back.className).toContain("min-h-11");
    await userEvent.click(back);
    expect(within(bar()).getByRole("heading", { name: "Peachyville" })).toBeInTheDocument();
    await userEvent.click(within(bar()).getByRole("button", { name: "Back to the Crossroads" }));
    expect(within(bar()).getByRole("heading", { name: "Crossroads" })).toBeInTheDocument();
    expect(within(bar()).queryByRole("button", { name: /Back to/ })).not.toBeInTheDocument();
  });
});

describe("AC-5: the Crossroads", () => {
  it("has the wordmark, the greeting and the four tiles", async () => {
    await atCrossroads();
    expect(screen.getByTestId("wordmark")).toHaveTextContent("Peachy Acres");
    expect(screen.getByTestId("wordmark").querySelector("img")?.getAttribute("src")).toBe("/icons/item-peach.png");
    expect(screen.getByRole("heading", { name: "Good morning, farmer!" })).toBeInTheDocument();
    expect(screen.getByText("What would you like to do today?")).toBeInTheDocument();
    const tiles = within(screen.getByRole("list", { name: "Paths" })).getAllByRole("button");
    expect(tiles.map((t) => t.querySelector(".font-rounded")?.textContent)).toEqual(["Your farm", "Peachyville", "Go fishing", "Go mining", "The Woods"]); // The Woods: spec 037
    await waitFor(() => expect(tiles[0]).toHaveAccessibleDescription("All quiet"));
    expect(tiles.map((t) => t.querySelector("img")?.getAttribute("src"))).toEqual([
      "/icons/farm-cottage.png",
      "/icons/menu-peachyville.png",
      "/icons/menu-fishing.png",
      "/icons/menu-mining.png",
      "/icons/menu-foraging.png",
    ]);
  });

  it("before the field loads, the farm tile shows the farm's name and Today waits", async () => {
    fakeServer();
    const real = vi.mocked(fetch).getMockImplementation()!;
    let release!: () => void;
    const held = new Promise<void>((r) => (release = r));
    vi.mocked(fetch).mockImplementation(async (url, init) => {
      if (url === "/api/v1/me/plots") await held; // spec 044: the Crossroads reads every plot
      return real(url as string, init);
    });
    render(<App />);
    await screen.findByRole("heading", { name: "Crossroads" });
    expect(screen.getByRole("button", { name: "Go to Wren Farm" })).toHaveAccessibleDescription("Wren Farm");
    expect(screen.queryByRole("heading", { name: "Today on the farm" })).not.toBeInTheDocument();
    await act(async () => release());
    expect(await screen.findByRole("heading", { name: "Today on the farm" })).toBeInTheDocument();
  });

  it("the farm tile and Today come from the field and the backpack", async () => {
    await atCrossroads({
      slots: field(growing(1, { ripe: true, wateredDays: 10 }), growing(2, { ripe: true, wateredDays: 10 }), growing(3)),
      items: [{ itemId: "gold", quantity: 5 }, { itemId: "strawberry-seeds", quantity: 3 }],
    });
    const farmTile = screen.getByRole("button", { name: "Go to Wren Farm" });
    await waitFor(() => expect(farmTile).toHaveAccessibleDescription("2 crops ready"));
    const today = screen.getByRole("region", { name: "Today on the farm" });
    expect(within(today).getAllByRole("button").map((b) => b.textContent)).toEqual([
      "Harvest 2 ripe crops›",
      "Water 1 crop›",
      "Plant strawberries (you have 3 seeds)›",
    ]);
    await userEvent.click(within(today).getByRole("button", { name: /Water 1 crop/ }));
    expect(tab("Farm")).toHaveAttribute("aria-current", "page");
  });

  it("a Today line can lead to Petunia, in the Explore tab", async () => {
    await atCrossroads({ items: [] });
    const today = await screen.findByRole("region", { name: "Today on the farm" });
    await userEvent.click(within(today).getByRole("button", { name: /Buy strawberry seeds from Petunia/ }));
    expect(within(bar()).getByRole("heading", { name: "Petunia McSprout" })).toBeInTheDocument();
    expect(within(bar()).getByRole("button", { name: "Back to Peachyville" })).toBeInTheDocument();
  });

  it("in Winter the farm is frozen and Today points at fishing", async () => {
    await atCrossroads({ month: "winturr" });
    const farmTile = screen.getByRole("button", { name: "Go to Wren Farm" });
    await waitFor(() => expect(farmTile).toHaveAccessibleDescription("Frozen for Winter"));
    expect(screen.getByRole("button", { name: "Go fishing" })).toHaveAccessibleDescription("Shiverdeep Pond");
    const today = screen.getByRole("region", { name: "Today on the farm" });
    await userEvent.click(within(today).getByRole("button", { name: /The ground is frozen/ }));
    expect(within(bar()).getByRole("heading", { name: "Go fishing" })).toBeInTheDocument();
  });

  it("a failed read leaves the extras out instead of going offline", async () => {
    fakeServer();
    const real = vi.mocked(fetch).getMockImplementation()!;
    vi.mocked(fetch).mockImplementation(async (url, init) =>
      url === "/api/v1/me/plots" ? new Response("", { status: 500 }) : real(url as string, init),
    );
    render(<App />);
    await screen.findByRole("heading", { name: "Crossroads" });
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByText("Can't reach the farm")).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Today on the farm" })).not.toBeInTheDocument();
  });
});

describe("AC-5: the words, from real state", () => {
  it("Gold", () => {
    expect(goldOf([])).toBe(0);
    expect(goldOf([{ itemId: "trout", quantity: 2 }, { itemId: "gold", quantity: 7 }])).toBe(7);
  });

  it("the farm tile", () => {
    expect(farmSubtitle(countsOf(field(growing(1, { ripe: true }))), "sprong")).toBe("1 crop ready");
    expect(farmSubtitle(countsOf(field(growing(1), growing(2))), "sprong")).toBe("2 crops need water");
    expect(farmSubtitle(countsOf(field(growing(1))), "sprong")).toBe("1 crop needs water");
    expect(farmSubtitle(countsOf(field(growing(1, { wateredToday: true }))), "sprong")).toBe("All quiet");
    expect(farmSubtitle(countsOf(field()), "winturr")).toBe("Frozen for Winter");
  });

  it("Today: at most three lines, watered crops and a full field leave theirs out", () => {
    const full = Array.from({ length: 10 }, (_, i) => growing(i + 1, { wateredToday: true }));
    expect(todayLines(countsOf(full), [], "soomer")).toEqual([]);
    expect(todayLines(countsOf(field()), [{ itemId: "peach-seeds", quantity: 1 }], "soomer")).toEqual([
      { text: "Plant peaches (you have 1 seed)", to: "plots" },
    ]);
    expect(todayLines(countsOf(field()), [], "fumble")).toEqual([{ text: "Buy pumpkin seeds from Petunia", to: "petunia" }]);
    expect(todayLines(countsOf(field()), [], "winturr")).toEqual([{ text: "The ground is frozen. Try fishing or mining.", to: "fishing" }]);
  });
});

describe("AC-6: the scenes hide the tab bar", () => {
  it("on the pond and in the tunnel, and back still works", async () => {
    expect((["pond", "tunnel", "fishing", "crossroads"] as Page[]).map(hidesTabs)).toEqual([true, true, false, false]);
    await atCrossroads();
    await userEvent.click(screen.getByRole("button", { name: "Go fishing" }));
    await userEvent.click(screen.getByRole("button", { name: /Puddlewick Pond/ }));
    expect(screen.queryByRole("navigation", { name: "Tabs" })).not.toBeInTheDocument();
    await userEvent.click(within(bar()).getByRole("button", { name: "Back to Go fishing" }));
    expect(screen.getByRole("navigation", { name: "Tabs" })).toBeInTheDocument();
  });
});

describe("AC-8: motion and VoiceOver", () => {
  it("tabs crossfade, also with Reduce Motion", () => {
    const css = readFileSync(path.resolve(import.meta.dirname, "../src/index.css"), "utf8");
    expect(css).toMatch(/\.screen-fade \{ animation: peachy-fade-in 0\.15s/);
  });

  it("tiles read as where they go, with what's there as the description", async () => {
    await atCrossroads();
    expect(screen.getByRole("button", { name: "Go mining" })).toHaveAccessibleDescription("Sproutstone Tunnel");
    expect(screen.getByRole("button", { name: "Go to Peachyville" })).toHaveAccessibleDescription("Visit the shops");
  });
});
