import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import path from "node:path";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Battle, FieldSlot } from "@shared/types";
import { plotsOf } from "./helpers/fakePlots";
import App, { farmStatLines } from "../src/App";
import AppShell, { shortDate, shortGold, shortStat } from "../src/components/AppShell";
import MenuItemRow from "../src/components/MenuItemRow";
import { forgetKnown } from "../src/known";
import { PAGES } from "../src/menus";
import { DRAG_CLOSES } from "../src/components/FarmMenu";
import { forgetPlaces, openedPlace, recentPlaces, renamePlaces } from "../src/recentPlaces";
import { openPlace } from "./helpers/nav";
import { fakeKennels } from "./helpers/fakeKennels";

// Covers docs/ux/app-shell.md: the top bar, the footer, and the launcher.

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));

const BATTLE: Battle = { id: "b1", enemy: "sasquatch", placeId: "acornwhistle-woods", enemyHp: 6, enemyHpMax: 6, turn: 0, status: "active" };
const slot = (n: number, over: Partial<FieldSlot> = {}): FieldSlot => ({ slot: n, crop: null, wateredDays: 0, wateredToday: false, ripe: false, ...over });
const field = (...slots: FieldSlot[]) => Array.from({ length: 10 }, (_, i) => slots.find((s) => s.slot === i + 1) ?? slot(i + 1));
const COW = { id: "c1", name: "Moo", fed: false, done: false };
const DOG = { id: "d1", name: "Biscuit", coat: "blenheim" as const, wentToday: false, fed: false, trough: 0 as const };

function server({ admin = false, battle = null as Battle | null, slots = field(), month = "sprong", barns = 0, coops = 0, kennels = 0, crafts = 0, failFirst = false, db = true } = {}) {
  const failed = new Set<string>();
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      if (failFirst && /\/(barns|coops|dogs)$/.test(url) && !failed.has(url)) {
        failed.add(url);
        throw new Error("down");
      }
      if (url === "/api/v1/me") return Response.json({ signedIn: true, admin });
      if (url === "/api/v1/me/character")
        return Response.json({
          character: {
            userName: "WrenPeach4",
            iconId: "fox",
            stats: { energy: { current: 86, max: 100 }, health: { current: 10, max: 10 } },
            date: { dayCount: 10, year: 1, month, day: 11 },
          },
        });
      if (url === "/api/v1/me/farm") return Response.json({ farm: { name: "Wren Farm", iconId: "cottage" } });
      if (url === "/api/v1/health") return Response.json({ ok: true, db });
      if (url === "/api/v1/me/inventory") return Response.json({ items: [{ itemId: "gold", quantity: 564 }, { itemId: "pickaxe", quantity: 1 }] });
      if (url === "/api/v1/me/plots") return Response.json(plotsOf(slots));
      if (url.startsWith("/api/v1/me/field")) return Response.json({ slots, plot: 1 });
      if (url === "/api/v1/me/mail") return Response.json({ letters: [] });
      if (url === "/api/v1/me/battle") return Response.json({ battle });
      if (url === "/api/v1/me/skills") return Response.json({ skills: [] });
      if (url === "/api/v1/me/barns")
        return Response.json({ barns: Array.from({ length: barns }, (_, i) => ({ barn: i + 1, stalls: [COW, COW, null, null], trough: 0 })), nextCost: {} });
      if (url === "/api/v1/me/coops") return Response.json({ coops: Array.from({ length: coops }, (_, i) => ({ coop: i + 1, nests: [COW, null, null, null], trough: 0 })), nextCost: {} });
      if (url === "/api/v1/me/dogs") return Response.json(fakeKennels(Array.from({ length: kennels * 4 }, (_, i) => (i === 0 ? DOG : null))));
      if (/\/(workbench|kitchen|magic-table)$/.test(url)) return Response.json({ built: crafts > 0, cost: {}, recipes: [] });
      if (url === "/api/v1/me/aquarium") return Response.json({ built: crafts > 0, cost: {}, capacity: 10, fish: [] });
      if (url === "/api/v1/me/bonfire") return Response.json({ built: crafts > 0, cost: {} });
      if (url === "/api/v1/me/smelters") return Response.json({ smelters: Array.from({ length: crafts }, (_, i) => ({ smelter: i + 1, ore: null, ready: false })), nextCost: {} });
      if (url === "/api/v1/me/creameries") return Response.json({ creameries: Array.from({ length: crafts }, (_, i) => ({ creamery: i + 1, making: null, ready: false })), nextCost: {} });
      if (url === "/api/v1/me/alchemy") return Response.json({ stands: Array.from({ length: crafts }, (_, i) => ({ stand: i + 1, making: null, ready: false })), nextCost: {} });
      throw new Error(`unexpected ${url}`);
    }),
  );
}

beforeEach(() => forgetKnown());
afterEach(() => vi.unstubAllGlobals());

const bar = () => screen.getByRole("banner");
const footer = () => screen.getByRole("contentinfo");
const launcher = () => screen.getByRole("dialog", { name: "The Crossroads" });
const openButton = () => within(footer()).getByRole("button", { name: /The Crossroads/ });

async function atStart(opts: Parameters<typeof server>[0] = {}) {
  server(opts);
  render(<App />);
  await screen.findByRole("heading", { name: "Todos" });
}

describe("SHELL-15: Todos is where the game opens", () => {
  it("has no Back, and lists what there is to do", async () => {
    await atStart();
    expect(within(bar()).getByRole("heading", { name: "Todos" })).toBeInTheDocument();
    expect(within(screen.getByRole("list", { name: "Todos" })).getByRole("button", { name: "Go: Mine in Pebblepick Tunnel" })).toBeInTheDocument();
    expect(within(bar()).queryByRole("button", { name: /^Back/ })).not.toBeInTheDocument();
  });

  it("the You section's Todos tile comes back to it", async () => {
    await atStart();
    await openPlace("Settings");
    await openPlace("Todos");
    expect(within(bar()).getByRole("heading", { name: "Todos" })).toBeInTheDocument();
  });

  it("SHELL-8: with the database down it says so, with no list", async () => {
    await atStart({ db: false });
    expect(screen.getByRole("status")).toHaveTextContent("The farm is closed. Try again soon.");
    expect(screen.queryByRole("list", { name: "Todos" })).not.toBeInTheDocument();
  });
});

describe("SHELL-2: the top bar is one row", () => {
  it("the centred name with the Library button, and no ☰, ⓘ, date, Peachies or stats", async () => {
    await atStart();
    const top = within(bar()).getByTestId("top-bar");
    expect(within(top).queryByRole("button", { name: /^Back/ })).not.toBeInTheDocument();
    expect(within(top).getByRole("heading", { name: "Todos" }).className).toContain("text-center");
    expect(within(bar()).queryByTestId("game-date")).not.toBeInTheDocument();
    expect(within(bar()).queryByTestId("hud-gold")).not.toBeInTheDocument();
    expect(within(bar()).queryByRole("meter")).not.toBeInTheDocument();
  });

  it("consolidated Barns has no deep-page Back button", async () => {
    await atStart({ barns: 1 });
    await openPlace("Barns");
    expect(within(bar()).queryByRole("button", { name: /^Back/ })).not.toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "Barn 1" })).toBeInTheDocument();
    expect(within(bar()).queryByRole("button", { name: /^Back/ })).not.toBeInTheDocument();
  });
});

describe("SHELL-16: every game page is a place", () => {
  it("puts the title and a static 120 point banner before the page content", () => {
    render(
      <AppShell menu={{ name: "Pond", bannerSrc: "/scenes/lazy-lure-pond-1.png", player: {} }}>
        <div data-testid="page-content">Content</div>
      </AppShell>,
    );
    const main = screen.getByRole("main");
    const header = screen.getByRole("banner");
    const banner = screen.getByTestId("location-banner");
    expect(main).toContainElement(header);
    expect(banner.className).toContain("h-[120px]");
    expect(within(banner).getByRole("img", { name: "Pond" })).toHaveAttribute("src", "/scenes/lazy-lure-pond-1.png");
    expect(header.compareDocumentPosition(screen.getByTestId("page-content"))).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(within(banner).queryByRole("button", { name: /^Back/ })).not.toBeInTheDocument();
  });
});

describe("SHELL-4: the footer", () => {
  it("energy and health on the left, the launcher button, Peachies over the level and the date over the year on the right", async () => {
    await atStart();
    const f = footer();
    expect(within(f).getAllByRole("button").map((b) => b.getAttribute("aria-label"))).toEqual(["Open The Crossroads"]);
    const [left, button, right] = Array.from(within(f).getByTestId("stats-row").children);
    expect(within(left as HTMLElement).getByRole("meter", { name: "Energy" })).toHaveTextContent(/^86$/);
    expect(within(left as HTMLElement).getByRole("meter", { name: "Health" })).toHaveTextContent(/^10$/);
    expect(button).toHaveAccessibleName("Open The Crossroads");
    expect(button!.querySelector("img")?.getAttribute("src")).toBe("/icons/menu-todos.png"); // where they are
    expect(await within(right as HTMLElement).findByTestId("hud-gold")).toHaveTextContent("564");
    expect(within(right as HTMLElement).getByTestId("game-date")).toHaveTextContent(/^Spring 11\s*Year 1$/);
    // Two equal spots on each side.
    for (const side of [left, right]) expect([...side!.children].map((c) => c.className.includes("flex-1 basis-0"))).toEqual([true, true]);
    expect(within(f).getByTestId("game-date")).toHaveAccessibleName("Spring 11, Year 1");
    expect(within(f).queryByRole("button", { name: "Home" })).not.toBeInTheDocument();
    expect(within(f).queryByRole("button", { name: "Bag" })).not.toBeInTheDocument();
    expect(shortDate({ dayCount: 119, year: 1, month: "winturr", day: 30 })).toBe("Winter 30");
  });

  it("the closed button shows the place they're in; a page with no tile has its parent's", async () => {
    await atStart();
    const picture = () => screen.getByTestId("launcher-picture").getAttribute("src");
    await openPlace("Mining");
    expect(picture()).toBe("/icons/menu-mining.png");
    await openPlace("The Lucky Peach, Casino");
    const lola = picture();
    expect(lola).toBe("/icons/shop-lola.png");
    await userEvent.click(await screen.findByRole("button", { name: /^Slots/ }));
    expect(within(bar()).getByRole("heading", { name: "Slots" })).toBeInTheDocument();
    expect(picture()).toBe(lola);
  });

  it("COMBAT-6: a battle has the launcher button too, and no Back", async () => {
    server({ battle: BATTLE });
    render(<App />);
    await screen.findByTestId("battle-fighters");
    expect(within(bar()).getByRole("heading", { name: "Acornwhistle Woods" })).toBeInTheDocument();
    expect(within(footer()).getByRole("button", { name: "Open The Crossroads" })).toBeInTheDocument();
    expect(within(footer()).getByRole("meter", { name: "Energy" })).toBeInTheDocument();
    expect(within(bar()).queryByRole("button", { name: /^Back/ })).not.toBeInTheDocument();
  });

  it("SHELL-13: the page runs on behind the bar, and its end scrolls clear of it", () => {
    const { rerender } = render(<AppShell menu={{ name: "Somewhere", bannerSrc: "/icons/menu-settings.png", player: {}, launcher: [] }}>x</AppShell>);
    const classes = footer().className.split(/\s+/);
    expect(classes).toEqual(expect.arrayContaining(["absolute", "bottom-0", "pointer-events-none", "pb-[max(0.5rem,env(safe-area-inset-bottom))]"]));
    expect(classes).not.toContain("bg-cream");
    expect(within(footer()).getByTestId("stats-row").className).toContain("pointer-events-auto");
    expect(screen.getByRole("main").className).toContain("pb-[calc(max(0.5rem,env(safe-area-inset-bottom))+5.25rem)]");
    // Solitaire and Hay There stop above it.
    for (const menu of [{ launcher: [], solidBar: true }, {}]) {
      rerender(<AppShell menu={{ name: "Somewhere", player: {}, ...menu }}>x</AppShell>);
      expect(footer().className).toContain("bg-cream");
      expect(footer().className).not.toContain("absolute");
      expect(screen.getByRole("main").className).toContain("pb-6");
    }
  });

  it("many Peachies are short, never rounded up, and read aloud in full", () => {
    expect([0, 940, 999, 1_000, 1_150, 1_199, 1_800, 1_980].map(shortStat)).toEqual(["0", "940", "999", "1k", "1.1k", "1.1k", "1.8k", "1.9k"]); // energy, from 1,000
    expect([0, 259, 9_999, 10_000, 12_399, 999_999, 1_250_000].map(shortGold)).toEqual(["0", "259", "9,999", "10k", "12.3k", "999.9k", "1.2m"]);
    render(<AppShell menu={{ name: "Somewhere", player: {}, gold: 12_399, launcher: [] }}>x</AppShell>);
    expect(screen.getByTestId("hud-gold")).toHaveAccessibleName("12399 gold");
    expect(screen.getByTestId("hud-gold")).toHaveTextContent("12.3k");
  });

  it("a thin bar under energy and health shows how full each is; VoiceOver reads the maximum", () => {
    const stats = { energy: { current: 450, max: 1800 }, health: { current: 26, max: 26 } };
    render(<AppShell menu={{ name: "Somewhere", player: { stats, level: 9 }, gold: 5298, launcher: [] }}>x</AppShell>);
    expect(screen.getByTestId("energy-bar").firstElementChild).toHaveStyle({ width: "25%" });
    expect(screen.getByTestId("health-bar").firstElementChild).toHaveStyle({ width: "100%" });
    expect(screen.getByRole("meter", { name: "Energy" })).toHaveAttribute("aria-valuetext", "450 of 1800");
    expect(screen.getByTestId("hud-gold").parentElement).toHaveTextContent(/^5,298\s*Lv 9$/);
  });

  it("the shell without stats, Peachies or a date still has the launcher button", () => {
    render(<AppShell menu={{ name: "Somewhere", bannerSrc: "/icons/menu-settings.png", player: {}, launcher: [] }}>x</AppShell>);
    expect(within(footer()).queryByRole("meter")).not.toBeInTheDocument();
    expect(within(footer()).queryByTestId("game-date")).not.toBeInTheDocument();
    expect(within(footer()).getByRole("button", { name: "Open The Crossroads" })).toBeInTheDocument();
  });
});

describe("SHELL-14: the launcher", () => {
  it("five sections of tiles, 4 per row, in order, under the title", async () => {
    await atStart({ barns: 1, coops: 1, kennels: 1, crafts: 1 });
    await userEvent.click(openButton());
    await waitFor(() => expect(within(launcher()).getByRole("region", { name: "Your farm" }).querySelectorAll("button")).toHaveLength(16));
    const l = launcher();
    expect(within(l).getAllByRole("heading").map((h) => h.textContent)).toEqual(["The Crossroads", "You", "Activities", "Your farm", "Town", "Miscellaneous"]);
    const tiles = (name: string) => within(within(l).getByRole("region", { name })).getAllByRole("button").map((b) => b.getAttribute("aria-label"));
    expect(tiles("Activities")).toEqual(["Fishing", "Mining", "Foraging"]);
    expect(tiles("Your farm")).toEqual(["Farm", "Plots", "Barns", "Coops", "Kennels", "Workbench", "Kitchen", "Smelters", "Creamery", "Alchemy", "Magic Table", "Aquarium", "Bonfire", "Sleep", "Mail", "Calendar"]);
    expect(tiles("Town")).toEqual(["Off the Hook, Fishmonger", "Rock Bottom, Rocks & jewels", "Seed You Later, Seeds & crops", "Bone to Pick, Monster hunter", "All Together Now, Community center", "Nailed It, Carpenter", "Brewitched, Wizard's Workshop", "The Moo-tique, Farm animals", "Seams Right, Clothier", "The Lucky Peach, Casino", "Join the Club, Guild hall", "Shelf Help, Library", "News Board, Jobs & updates"]);
    expect(tiles("You")).toEqual(["Todos", "Bag", "Fishe-dex", "Profile", "Relationships"]);
    expect(tiles("Miscellaneous")).toEqual(["Dice", "Life Counter", "Solitaire", "Settings", "Updater", "Share"]);
    expect(within(l).getAllByRole("list")[0]!.className).toContain("grid-cols-4");
  });

  it("TOWN-1, SHELL-14: a Town tile shows what the place is, and is read with its name; the News Board keeps its own", async () => {
    await atStart();
    await userEvent.click(openButton());
    const tile = within(launcher()).getByRole("button", { name: "Nailed It, Carpenter" });
    expect(tile).toHaveTextContent(/^Carpenter$/);
    expect([...within(launcher()).getByRole("region", { name: "Town" }).querySelectorAll("button")].map((b) => b.textContent)).toEqual(["Fishmonger", "Rocks & jewels", "Seeds & crops", "Monster hunter", "Community center", "Carpenter", "Wizard's Workshop", "Farm animals", "Clothier", "Casino", "Guild hall", "Library", "News Board"]);
  });

  it("tiles' pictures: the places, the farm, the storefronts, Todos", async () => {
    await atStart({ month: "winturr" });
    await userEvent.click(openButton());
    const src = (name: string) => within(launcher()).getByRole("button", { name }).querySelector("img")?.getAttribute("src");
    expect(src("Fishing")).toBe("/icons/menu-fishing.png");
    expect(src("Mining")).toBe("/icons/menu-mining.png");
    expect(src("Foraging")).toBe("/icons/menu-foraging.png");
    expect(src("Farm")).toBe("/icons/farm-cottage.png");
    expect(src("Plots")).toBe("/icons/field-soil.png");
    expect(src("Off the Hook, Fishmonger")).toBe("/icons/shop-gill.png");
    expect(src("Todos")).toBe("/icons/menu-todos.png");
  });

  it("the button opens and closes it; a tile goes there and closes it", async () => {
    await atStart();
    expect(screen.queryByRole("dialog", { name: "The Crossroads" })).not.toBeInTheDocument();
    await userEvent.click(openButton());
    expect(openButton()).toHaveAccessibleName("Close The Crossroads");
    expect(openButton()).toHaveAttribute("aria-expanded", "true");
    await userEvent.click(openButton());
    expect(screen.queryByRole("dialog", { name: "The Crossroads" })).not.toBeInTheDocument();
    await openPlace("Mining");
    expect(screen.queryByRole("dialog", { name: "The Crossroads" })).not.toBeInTheDocument();
    expect(within(bar()).getByRole("heading", { name: "Pebblepick Tunnel" })).toBeInTheDocument();
  });

  it("Escape closes it; other keys don't", async () => {
    await atStart();
    await userEvent.click(openButton());
    await userEvent.keyboard("a");
    expect(launcher()).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog", { name: "The Crossroads" })).not.toBeInTheDocument();
  });

  it.each([
    ["Fishing", "Lazy Lure Pond"],
    ["Mining", "Pebblepick Tunnel"],
    ["Foraging", "Acornwhistle Woods"],
    ["Farm", "Wren Farm"],
    ["Plots", "Plots"],
    ["Barns", "Barns"],
    ["Coops", "Coops"],
    ["Kennels", "Kennels"],
    ["Mail", "Mailbox"],
    ["The Lucky Peach, Casino", "The Lucky Peach"],
    ["Profile", "Profile"],
    ["Settings", "Settings"],
    ["Bag", "Bag"],
    ["Dice", "Dice"],
    ["Life Counter", "Life Counter"],
  ])("%s opens %s, with no Back", async (tile, title) => {
    await atStart({ barns: 1, coops: 1, kennels: 1 });
    await openPlace(tile);
    expect(within(bar()).getByRole("heading", { name: title })).toBeInTheDocument();
    expect(within(bar()).queryByRole("button", { name: /Back/ })).not.toBeInTheDocument();
  });

  it("GATHER-1: in Winter the activities open the same places", async () => {
    await atStart({ month: "winturr" });
    await openPlace("Mining");
    expect(within(bar()).getByRole("heading", { name: "Pebblepick Tunnel" })).toBeInTheDocument();
  });

  it("Sleep opens its own page from anywhere", async () => {
    await atStart();
    await openPlace("Fishing");
    await openPlace("Sleep");
    expect(await screen.findByRole("heading", { name: "Ready for tomorrow?" })).toBeInTheDocument();
    expect(within(bar()).getByRole("heading", { name: "Sleep" })).toBeInTheDocument();
  });

  it("Admin only for admins, last in Miscellaneous", async () => {
    await atStart({ admin: true });
    await userEvent.click(openButton());
    const misc = within(launcher()).getByRole("region", { name: "Miscellaneous" });
    expect(within(misc).getAllByRole("button").at(-1)).toHaveAccessibleName("Admin");
    await userEvent.click(within(misc).getByRole("button", { name: "Admin" }));
    expect(within(bar()).getByRole("heading", { name: "Admin" })).toBeInTheDocument();
  });

  it("tiles show no badges", async () => {
    await atStart();
    await userEvent.click(openButton());
    expect(within(launcher()).queryByTestId(/badge/)).not.toBeInTheDocument();
  });

  it("is drawn before it opens, hidden and out of reach", async () => {
    await atStart();
    const l = screen.getByTestId("launcher");
    expect(l).toHaveAttribute("aria-hidden", "true");
    expect(l.className).toContain("pointer-events-none");
  });

  it("a tap on the dimmed page closes it, and the arrow on the button shows only while it's open", async () => {
    await atStart();
    expect(screen.getByTestId("menu-arrow")).toHaveAttribute("data-way", "up");
    await userEvent.click(openButton());
    expect(screen.getByTestId("menu-arrow")).toHaveAttribute("data-way", "down");
    expect(screen.getByTestId("launcher-picture")).toHaveAttribute("src", "/farm/farm-menu.webp");
    await userEvent.click(screen.getByTestId("menu-backdrop"));
    expect(screen.queryByRole("dialog", { name: "The Crossroads" })).not.toBeInTheDocument();
  });

  it("dragging its top far enough down closes it; a short drag, or one cut off, springs back", async () => {
    await atStart();
    await userEvent.click(openButton());
    const top = screen.getByTestId("menu-top");
    const pull = (to: number, end: "pointerUp" | "pointerCancel") => {
      fireEvent.pointerMove(top, { clientY: 500 }); // nothing held yet
      fireEvent.pointerDown(top, { clientY: 100 });
      fireEvent.pointerMove(top, { clientY: 100 + to });
      fireEvent[end](top, { clientY: 100 + to });
    };
    pull(DRAG_CLOSES - 10, "pointerUp");
    expect(launcher()).not.toHaveAttribute("style", expect.stringContaining("translate"));
    pull(DRAG_CLOSES + 50, "pointerCancel");
    expect(launcher()).toBeInTheDocument();
    pull(DRAG_CLOSES + 10, "pointerUp");
    expect(screen.queryByRole("dialog", { name: "The Crossroads" })).not.toBeInTheDocument();
  });

  it("SHELL-17: when it can't find out, the tiles show; with none after all, those pages say so", async () => {
    await atStart({ failFirst: true });
    await openPlace("Barns");
    expect(await screen.findByText("No barns yet.")).toBeInTheDocument();
    await openPlace("Coops");
    expect(await screen.findByText("No coops yet.")).toBeInTheDocument();
    await openPlace("Kennels");
    expect(await screen.findByText("No kennels yet.")).toBeInTheDocument();
  });
});

describe("SHELL-17: only what the player has", () => {
  const farmTiles = () => within(within(launcher()).getByRole("region", { name: "Your farm" })).getAllByRole("button").map((b) => b.getAttribute("aria-label"));
  const settled = async () => {
    for (const path of ["barns", "coops", "dogs", "workbench", "kitchen", "smelters", "creameries", "alchemy", "magic-table", "aquarium", "bonfire"]) await waitFor(() => expect(fetch).toHaveBeenCalledWith(`/api/v1/me/${path}`, expect.anything()));
    await act(async () => void (await new Promise((r) => setTimeout(r, 20))));
  };

  it("a new player sees five tiles", async () => {
    await atStart();
    await userEvent.click(openButton());
    await settled();
    expect(farmTiles()).toEqual(["Farm", "Plots", "Sleep", "Mail", "Calendar"]);
  });

  it("each building shows by itself, in its place", async () => {
    await atStart({ coops: 1, crafts: 1 });
    await userEvent.click(openButton());
    await settled();
    expect(farmTiles()).toEqual(["Farm", "Plots", "Coops", "Workbench", "Kitchen", "Smelters", "Creamery", "Alchemy", "Magic Table", "Aquarium", "Bonfire", "Sleep", "Mail", "Calendar"]);
  });
});

describe("SHELL-1, SHELL-6: only deep pages have a parent", () => {
  it("launcher pages have none; deep pages go to theirs", () => {
    for (const page of ["empty-launcher", "farm", "pond", "tunnel", "woodland", "inventory", "profile", "settings", "gill", "lola", "plots", "barns", "coops", "mailbox", "admin", "battle"] as const)
      expect(PAGES[page].parent).toBeUndefined();
    expect(PAGES.plot.parent).toBe("plots");
    expect(PAGES.barn.parent).toBe("barns");
    expect(PAGES.coop.parent).toBe("coops");
    expect(PAGES.slots.parent).toBe("lola");
    expect(PAGES.blackjack.parent).toBe("lola");
    expect(PAGES["admin-player"].parent).toBe("admin");
    expect(PAGES["admin-log"].parent).toBe("admin");
    expect(PAGES.farmers.parent).toBe("settings");
  });

  it("Barn content stays on the consolidated Barns page", async () => {
    await atStart({ barns: 1 });
    await openPlace("Barns");
    expect(await screen.findByRole("heading", { name: "Barn 1" })).toBeInTheDocument();
    expect(within(bar()).getByRole("heading", { name: "Barns" })).toBeInTheDocument();
  });
});

describe("SHELL-9: moving around", () => {
  it("each page keeps its scroll position", () => {
    const page = (key: string) => (
      <AppShell menu={{ name: key, bannerSrc: "/icons/menu-settings.png", player: {}, scrollKey: key }}>x</AppShell>
    );
    const { rerender, container } = render(page("bag"));
    const main = container.querySelector("main")!;
    main.scrollTop = 120;
    fireEvent.scroll(main);
    rerender(page("you"));
    expect(main.scrollTop).toBe(0);
    rerender(page("bag"));
    expect(main.scrollTop).toBe(120);
  });

  it("a jump from the launcher crossfades; the page's name shows at once", async () => {
    await atStart();
    await openPlace("Settings");
    expect(screen.getByTestId("screen").className).toContain("screen-fade");
    expect(within(bar()).getByRole("heading").className).not.toContain("title-fade");
  });
});

describe("FARMUI-1: the farm page", () => {
  it("the banner, then the day and what the farm has", async () => {
    await atStart({ barns: 1, coops: 2, kennels: 2 });
    await openPlace("Farm");
    const stats = await screen.findByRole("list", { name: "Farm stats" });
    await waitFor(() => expect(within(stats).getAllByRole("listitem")).toHaveLength(5));
    expect(within(stats).getAllByRole("listitem").map((li) => li.textContent)).toEqual([
      "Day 11 on the farm",
      "1 plot",
      "1 barn · 2 cows",
      "2 coops · 2 chickens",
      "1 dog",
    ]);
    expect(screen.getByRole("button", { name: "Change your farm's name" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Plots|Sleep|Mailbox/ })).not.toBeInTheDocument();
  });

  it("leaves out what it couldn't read, and counts one and many", () => {
    expect(farmStatLines({}, undefined)).toEqual([]);
    expect(farmStatLines({ plots: 2, barns: 0, cows: 0, coops: 1, chickens: 1, dogs: 0 }, undefined).map((l) => l.text)).toEqual(["2 plots", "0 barns · 0 cows", "1 coop · 1 chicken", "0 dogs"]);
  });
});

describe("DS-13: dense rows", () => {
  it("40 px pictures, at least 44 pt tall, one truncated line, an optional badge", () => {
    render(<MenuItemRow iconSrc="/icons/menu-mailbox.png" name="Mailbox" description="No new letters" onClick={() => {}} />);
    const row = screen.getByRole("button", { name: /Mailbox/ });
    const img = row.querySelector("img")!;
    expect(img.getAttribute("width")).toBe("40");
    expect(img.className).toContain("h-10 w-10");
    expect(row.className).toContain("min-h-11");
    expect(row.querySelector(".truncate.text-sm")).toHaveTextContent("No new letters");
    expect(screen.queryByTestId("row-badge")).not.toBeInTheDocument();
    expect(row).not.toHaveAttribute("aria-describedby");
  });
});

describe("ACT-1, ACT-2: action screens", () => {
  it("the banner like every page's, then progress and actions", async () => {
    await atStart();
    await openPlace("Mining");
    const stage = screen.getByTestId("location-banner");
    const button = screen.getByRole("button", { name: /Swing your pickaxe/ });
    expect(stage.querySelector("img")).toHaveAttribute("src", "/avatar/stages/mining.webp");
    const progress = screen.getByRole("progressbar", { name: "Mining skill progress" });
    const actions = screen.getByLabelText("Activity actions");
    // At the very top, above the page's name (SHELL-16).
    expect(stage.compareDocumentPosition(within(bar()).getByRole("heading", { name: /Tunnel$/ }))).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(stage.compareDocumentPosition(progress)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(actions).toContainElement(button);
    expect(progress.compareDocumentPosition(actions)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(button.compareDocumentPosition(screen.getByTestId("carry"))).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });
});

// Bug 2026-12-19 (the user's recording): pages filled in after they opened. What the game already
// knows is read when it starts and shown the moment a page opens, then refreshed.
describe("SHELL-16: a picture fills the top of the page", () => {
  const SCENE = { name: "Barns", bannerSrc: "/farm/barns-banner.webp", bannerFit: "cover" as const, bannerAlt: "", player: {}, launcher: [] };
  const show = (menu: Parameters<typeof AppShell>[0]["menu"]) => render(<AppShell menu={menu}>x</AppShell>);

  it("the whole picture starts below the status bar and the island, above the page's name", () => {
    show(SCENE);
    const banner = screen.getByTestId("location-banner");
    expect(banner.className).toContain("pt-[var(--safe-top,env(safe-area-inset-top))]");
    const art = banner.querySelector("img")!;
    expect(art).toHaveAttribute("src", "/farm/barns-banner.webp");
    expect(art.className).toContain("aspect-[3/1]"); // the banners' own shape, so nothing is cut off at any width
    expect(within(banner).getByTestId("hero-blend")).toHaveAttribute("aria-hidden", "true");
    expect(banner.compareDocumentPosition(screen.getByRole("heading", { name: "Barns" }))).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it("a page with no scene keeps the solid strip, its name first and its picture on a card", () => {
    show({ ...SCENE, name: "Settings", bannerSrc: "/icons/menu-settings.png", bannerFit: "contain" });
    expect(screen.queryByTestId("status-scrim")).not.toBeInTheDocument();
    expect(screen.getByTestId("status-strip").style.opacity).toBe("");
    expect(screen.getByTestId("location-banner").compareDocumentPosition(screen.getByRole("heading", { name: "Settings" }))).toBe(Node.DOCUMENT_POSITION_PRECEDING);
  });

  it("the scrim is the same for every banner, and white on it reads over any picture", () => {
    const css = readFileSync(path.resolve(import.meta.dirname, "../src/index.css"), "utf8");
    const [, r, g, b, alpha, until] = /\.status-scrim \{ background: linear-gradient\(rgb\((\d+) (\d+) (\d+) \/ ([\d.]+)\) (\d+)%/.exec(css)!.map(Number);
    const light = (v: number) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
    const over = (dark: number) => light(255 * (1 - alpha!) + dark * alpha!); // the worst case: pure white
    const contrast = 1.05 / (0.2126 * over(r!) + 0.7152 * over(g!) + 0.0722 * over(b!) + 0.05);
    expect(contrast).toBeGreaterThanOrEqual(4.5);
    expect(until).toBeGreaterThanOrEqual(60); // down past the clock
  });

  /** jsdom lays nothing out: a 209-point picture under a 62-point status bar, and the name after it. */
  function laidOut(scrollTop: number) {
    const main = screen.getByRole("main");
    const strip = screen.getByTestId("status-strip");
    const title = screen.getByTestId("top-bar");
    Object.defineProperty(strip, "offsetHeight", { configurable: true, value: 62 });
    Object.defineProperty(screen.getByTestId("location-banner").parentElement!, "offsetHeight", { configurable: true, value: 209 });
    strip.getBoundingClientRect = () => ({ bottom: 62 }) as DOMRect;
    title.getBoundingClientRect = () => ({ bottom: 257 - scrollTop }) as DOMRect;
    main.scrollTop = scrollTop;
    fireEvent.scroll(main);
    return Number(strip.style.opacity);
  }

  it("scrolling turns the scrim into the solid strip bit by bit, solid as the picture leaves", () => {
    show(SCENE);
    const seen = [0, 40, 70, 100, 130, 147, 400].map(laidOut);
    expect(seen.slice(0, 2)).toEqual([0, 0]);
    expect(seen.slice(-2)).toEqual([1, 1]);
    expect(seen).toEqual([...seen].sort((a, b) => a - b));
    expect(seen[3]).toBeGreaterThan(0.3);
    expect(seen[3]).toBeLessThan(0.7);
  });

  it("pulled down at its top, a page shows terracotta above the picture; not once it has scrolled", () => {
    show(SCENE);
    const behind = screen.getByTestId("behind-picture");
    const main = screen.getByRole("main");
    // iOS draws nothing placed above a scroller's start, so it's behind the page, not in it.
    expect(main).not.toContainElement(behind);
    expect(behind.compareDocumentPosition(main)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(behind.className).toContain("bg-peach-600");
    expect(main.className).toContain("relative");
    laidOut(0);
    expect(behind).not.toHaveClass("invisible");
    laidOut(60);
    expect(behind).toHaveClass("invisible");
    laidOut(0);
    expect(behind).not.toHaveClass("invisible");
  });

  it("SHELL-20: once the name has scrolled away a small one shows, with Back on deep pages", async () => {
    const onClick = vi.fn();
    show({ ...SCENE, back: { ariaLabel: "Back to Barns", onClick } });
    const small = screen.getByTestId("small-title");
    laidOut(100);
    expect(small).toHaveAttribute("aria-hidden", "true");
    laidOut(200);
    expect(small).toHaveAttribute("aria-hidden", "false");
    expect(small).toHaveTextContent("Barns");
    await userEvent.click(within(small).getByRole("button", { name: "Back to Barns" }));
    expect(onClick).toHaveBeenCalled();
    laidOut(0);
    expect(small).toHaveAttribute("aria-hidden", "true");
  });
});

describe("SHELL-18: Recent", () => {
  const recent = () => within(within(launcher()).getByRole("region", { name: "Recent" })).getAllByRole("button").map((b) => b.getAttribute("aria-label"));

  it("isn't there until a place is opened; then the last four, newest first, once each", async () => {
    await atStart();
    await userEvent.click(openButton());
    expect(within(launcher()).queryByRole("region", { name: "Recent" })).not.toBeInTheDocument();
    await userEvent.click(openButton());
    for (const place of ["Bag", "Mining", "Mail", "Bag", "Plots", "Dice"]) await openPlace(place);
    await userEvent.click(openButton());
    expect(recent()).toEqual(["Dice", "Plots", "Bag", "Mail"]);
    await userEvent.click(within(within(launcher()).getByRole("region", { name: "Recent" })).getByRole("button", { name: "Mail" }));
    expect(within(bar()).getByRole("heading", { name: "Mailbox" })).toBeInTheDocument();
  });

  it("a place whose tile isn't shown isn't in it", async () => {
    openedPlace("WrenPeach4", "dice");
    openedPlace("WrenPeach4", "barns");
    await atStart();
    await userEvent.click(openButton());
    expect(recent()).toEqual(["Dice"]);
  });

  it("each farmer has their own; a new name keeps it and a deleted farmer's goes", () => {
    openedPlace("Ann", "bag");
    openedPlace("Bob", "dice");
    renamePlaces("Ann", "Anna");
    renamePlaces("Bob", "Bob");
    expect([recentPlaces("Ann"), recentPlaces("Anna"), recentPlaces("Bob")]).toEqual([[], ["bag"], ["dice"]]);
    forgetPlaces("Bob");
    expect(recentPlaces("Bob")).toEqual([]);
  });
});

describe("SHELL-19: searching The Crossroads", () => {
  const found = () => within(within(launcher()).getByRole("region", { name: "Found" })).queryAllByRole("button").map((b) => b.getAttribute("aria-label"));
  const look = async (words: string) => {
    const box = within(launcher()).getByRole("textbox", { name: "Search The Crossroads" });
    await userEvent.clear(box);
    await userEvent.type(box, words);
  };

  it("finds places by name, by what they are and by section; one opens", async () => {
    await atStart();
    await userEvent.click(openButton());
    await userEvent.click(within(launcher()).getByRole("button", { name: "Search" }));
    expect(within(launcher()).getByRole("region", { name: "Town" })).toBeInTheDocument(); // nothing typed yet
    await look("FISH");
    expect(found()).toEqual(["Fishe-dex", "Fishing", "Off the Hook, Fishmonger"]);
    await look("activities");
    expect(found()).toEqual(["Fishing", "Mining", "Foraging"]);
    await look("zebra");
    expect(within(launcher()).getByRole("status")).toHaveTextContent("Nothing called that.");
    await look("seeds");
    expect(found()).toEqual(["Seed You Later, Seeds & crops"]);
    await look("life c");
    await userEvent.click(within(launcher()).getByRole("button", { name: "Life Counter" }));
    expect(within(bar()).getByRole("heading", { name: "Life Counter" })).toBeInTheDocument();
  });

  it("closing the menu, or the x, clears it", async () => {
    await atStart();
    await userEvent.click(openButton());
    await userEvent.click(within(launcher()).getByRole("button", { name: "Search" }));
    await look("bag");
    await userEvent.click(within(launcher()).getByRole("button", { name: "Stop searching" }));
    expect(within(launcher()).getByRole("heading", { name: "The Crossroads" })).toBeInTheDocument();
    await userEvent.click(within(launcher()).getByRole("button", { name: "Search" }));
    await look("bag");
    await userEvent.click(openButton());
    await userEvent.click(openButton());
    expect(within(launcher()).queryByRole("textbox")).not.toBeInTheDocument();
  });
});

describe("SHELL-10: no pop-in", () => {
  async function settled(opts: Parameters<typeof server>[0] = {}) {
    await atStart(opts);
    await waitFor(() => expect(fetch).toHaveBeenCalledWith("/api/v1/me/dogs", expect.anything()));
    await act(() => new Promise((r) => setTimeout(r, 20)));
    await userEvent.click(openButton());
  }
  const clickNow = (el: HTMLElement) => act(() => el.click());

  it("the farm opens with its stats", async () => {
    await settled({ barns: 1 });
    await clickNow(within(launcher()).getByRole("button", { name: "Farm" }));
    expect(screen.getByTestId("farm-stat-barns")).toHaveTextContent("1 barn · 2 cows");
    expect(screen.getByTestId("farm-stat-plots")).toHaveTextContent("1 plot");
  });

  it("an action screen opens with the tool, the bag and the button ready", async () => {
    await settled();
    await clickNow(within(launcher()).getByRole("button", { name: "Mining" }));
    expect(screen.getByRole("button", { name: /Swing your pickaxe/ })).toBeEnabled();
    expect(screen.getByTestId("carry")).toHaveTextContent("Tool: Wooden Pickaxe");
  });

  it("the Bag opens with its items", async () => {
    await settled();
    await clickNow(within(launcher()).getByRole("button", { name: "Bag" }));
    expect(screen.getByRole("list", { name: "Your items" })).toBeInTheDocument();
  });
});
