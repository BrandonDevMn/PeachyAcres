import { readFileSync } from "node:fs";
import path from "node:path";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { plotsOf } from "./helpers/fakePlots";
import App from "../src/App";
import { goldOf } from "../src/home";
import type { FieldSlot } from "@shared/types";
import { openPlace, openTab } from "./helpers/nav";

// Covers docs/ux/design-system.md, phase 1: AC-1, AC-2, AC-4, AC-5 (words) and AC-8. The tab
// bar, tiles, Today panel and hidden tabs (AC-3, AC-5, AC-6) were replaced by docs/ux/app-shell.md
// (tests/ui-rewrite.test.tsx). AC-7 (widths 320 to
// 430) is checked with screenshots and on the device.

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));

const empty = (slot: number): FieldSlot => ({ slot, crop: null, wateredDays: 0, wateredToday: false, ripe: false });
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

async function atCrossroads(opts: Parameters<typeof fakeServer>[0] = {}) {
  const fetchMock = fakeServer(opts);
  render(<App />);
  await screen.findByRole("heading", { name: "Todos" });
  return fetchMock;
}

describe("DS-1, DS-2: the palette", () => {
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

describe("SHELL-4: the stats and Peachies", () => {
  it("shows where you are, the date, energy and health with numbers, and Peachies", async () => {
    await atCrossroads();
    expect(within(bar()).getByRole("heading", { name: "Todos" })).toBeInTheDocument();
    // docs/ux/app-shell.md: the date, stats and Peachies moved to the footer.
    const footer = screen.getByRole("contentinfo");
    expect(within(footer).getByTestId("game-date")).toHaveTextContent("Spring 1");
    expect(within(footer).getByRole("meter", { name: "Energy" })).toHaveTextContent(/^80$/);
    expect(within(footer).getByRole("meter", { name: "Health" })).toHaveTextContent(/^10$/);
    expect(await within(footer).findByTestId("hud-gold")).toHaveAccessibleName("46 gold");
    expect(within(screen.getByRole("contentinfo")).getByTestId("hud-gold").querySelector("img")?.getAttribute("src")).toBe("/icons/item-gold.png");
  });

  it("Peachies keeps up after a trade", async () => {
    fakeServer({ items: [{ itemId: "gold", quantity: 46 }, { itemId: "trout", quantity: 1 }] });
    render(<App />);
    await screen.findByRole("heading", { name: "Todos" });
    await openPlace(/Off the Hook/);
    await userEvent.click(await screen.findByRole("button", { name: "Sell to Gill" }));
    await userEvent.click(await screen.findByRole("button", { name: "Trout, 1, Common" }));
    await userEvent.click(await screen.findByRole("button", { name: /Sell 1/ }));
    await waitFor(() => expect(within(screen.getByRole("contentinfo")).getByTestId("hud-gold")).toHaveAccessibleName("51 gold"));
  });

  it("no Peachies shows before the backpack has loaded", async () => {
    fakeServer();
    const real = vi.mocked(fetch).getMockImplementation()!;
    vi.mocked(fetch).mockImplementation(async (url, init) =>
      url === "/api/v1/me/inventory" ? new Promise<Response>(() => {}) : real(url as string, init),
    );
    render(<App />);
    await screen.findByRole("heading", { name: "Todos" });
    expect(screen.queryByTestId("hud-gold")).not.toBeInTheDocument();
  });
});

describe("SHELL-6: back buttons in the top bar", () => {
  it("say where they go and go there, one level at a time; a shop has none", async () => {
    await atCrossroads();
    await openPlace(/Off the Hook/);
    expect(within(bar()).queryByRole("button", { name: /^Back/ })).not.toBeInTheDocument();
    await openPlace(/Shelf Help/);
    await userEvent.click(await screen.findByRole("button", { name: /^Places/ }));
    const back = within(bar()).getByRole("button", { name: "Back to Shelf Help" });
    expect(back).toHaveTextContent("‹Back"); // docs/ux/app-shell.md
    expect(back.className).toContain("min-h-11");
    await userEvent.click(back);
    expect(within(bar()).getByRole("heading", { name: "Shelf Help" })).toBeInTheDocument();
    expect(within(bar()).queryByRole("button", { name: /Back to/ })).not.toBeInTheDocument();
  });
});

describe("the words, from real state", () => {
  it("Peachies", () => {
    expect(goldOf([])).toBe(0);
    expect(goldOf([{ itemId: "trout", quantity: 2 }, { itemId: "gold", quantity: 7 }])).toBe(7);
  });

});

describe("SHELL-9, DS-19: motion and VoiceOver", () => {
  it("jumps from the launcher crossfade (docs/ux/app-shell.md), also with Reduce Motion", () => {
    const css = readFileSync(path.resolve(import.meta.dirname, "../src/index.css"), "utf8");
    expect(css).toMatch(/\.screen-fade \{ animation: peachy-fade-in 0\.15s/);
  });

  it("DS-19: launcher tiles read as where they go; their pictures are decoration", async () => {
    await atCrossroads();
    await userEvent.click(screen.getByRole("button", { name: "Open The Crossroads" }));
    const tile = within(screen.getByRole("dialog", { name: "The Crossroads" })).getByRole("button", { name: "Mining" });
    expect(tile.querySelector("img")?.getAttribute("alt")).toBe("");
  });
});
