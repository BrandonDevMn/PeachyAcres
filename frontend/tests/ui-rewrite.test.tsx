import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Battle, FieldSlot } from "@shared/types";
import { plotsOf } from "./helpers/fakePlots";
import App, { farmStatLines } from "../src/App";
import AppShell, { shortDate } from "../src/components/AppShell";
import MenuItemRow from "../src/components/MenuItemRow";
import { forgetKnown } from "../src/known";
import { PAGES } from "../src/menus";
import { openPlace } from "./helpers/nav";
import { fakeKennels } from "./helpers/fakeKennels";

// Covers docs/ux/app-shell.md: the top bar, the footer, the launcher and the empty launcher.

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));

const BATTLE: Battle = { id: "b1", enemy: "sasquatch", placeId: "blossomwood-grove", enemyHp: 6, enemyHpMax: 6, turn: 0, status: "active" };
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
      if (/\/(workbench|kitchen)$/.test(url)) return Response.json({ built: crafts > 0, cost: {}, recipes: [] });
      if (url === "/api/v1/me/smelters") return Response.json({ smelters: Array.from({ length: crafts }, (_, i) => ({ smelter: i + 1, ore: null, ready: false })), nextCost: {} });
      if (url === "/api/v1/me/creameries") return Response.json({ creameries: Array.from({ length: crafts }, (_, i) => ({ creamery: i + 1, making: null, ready: false })), nextCost: {} });
      throw new Error(`unexpected ${url}`);
    }),
  );
}

beforeEach(() => forgetKnown());
afterEach(() => vi.unstubAllGlobals());

const bar = () => screen.getByRole("banner");
const footer = () => screen.getByRole("contentinfo");
const launcher = () => screen.getByRole("dialog", { name: "Places" });
const openButton = () => within(footer()).getByRole("button", { name: /places/ });

async function atStart(opts: Parameters<typeof server>[0] = {}) {
  server(opts);
  render(<App />);
  await screen.findByRole("heading", { name: "Welcome" });
}

describe("SHELL-15: the empty launcher", () => {
  it("is where the game opens: Welcome, an arrow down at the launcher button, no Back", async () => {
    await atStart();
    expect(within(bar()).getByRole("heading", { name: "Welcome" })).toBeInTheDocument();
    expect(screen.getByText("Welcome", { selector: "p" })).toBeInTheDocument();
    expect(screen.getByTestId("launcher-arrow")).toHaveTextContent("↓");
    expect(within(bar()).queryByRole("button")).not.toBeInTheDocument();
  });

  it("the You section's Welcome tile comes back to it", async () => {
    await atStart();
    await openPlace("Settings");
    await openPlace("Welcome");
    expect(within(bar()).getByRole("heading", { name: "Welcome" })).toBeInTheDocument();
  });

  it("SHELL-8: with the database down it says so, with no arrow", async () => {
    await atStart({ db: false });
    expect(screen.getByRole("status")).toHaveTextContent("The farm is closed. Try again soon.");
    expect(screen.queryByTestId("launcher-arrow")).not.toBeInTheDocument();
  });
});

describe("SHELL-2: the top bar is one row", () => {
  it("the centred name, and no ☰, ⓘ, date, Peachies or stats", async () => {
    await atStart();
    const top = within(bar()).getByTestId("top-bar");
    expect(within(top).queryByRole("button")).not.toBeInTheDocument();
    expect(within(top).getByRole("heading", { name: "Welcome" }).className).toContain("text-center");
    expect(within(bar()).queryByTestId("game-date")).not.toBeInTheDocument();
    expect(within(bar()).queryByTestId("hud-gold")).not.toBeInTheDocument();
    expect(within(bar()).queryByRole("meter")).not.toBeInTheDocument();
  });

  it("consolidated Barns has no deep-page Back button", async () => {
    await atStart({ barns: 1 });
    await openPlace("Barns");
    expect(within(bar()).queryByRole("button")).not.toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "Barn 1" })).toBeInTheDocument();
    expect(within(bar()).queryByRole("button")).not.toBeInTheDocument();
  });
});

describe("SHELL-16: every game page is a place", () => {
  it("puts the title and a static 120 point banner before the page content", () => {
    render(
      <AppShell menu={{ name: "Pond", bannerSrc: "/scenes/puddlewick-pond-1.png", player: {} }}>
        <div data-testid="page-content">Content</div>
      </AppShell>,
    );
    const main = screen.getByRole("main");
    const header = screen.getByRole("banner");
    const banner = screen.getByTestId("location-banner");
    expect(main).toContainElement(header);
    expect(banner.className).toContain("h-[120px]");
    expect(within(banner).getByRole("img", { name: "Pond" })).toHaveAttribute("src", "/scenes/puddlewick-pond-1.png");
    expect(header.compareDocumentPosition(screen.getByTestId("page-content"))).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(within(banner).queryByRole("button")).not.toBeInTheDocument();
  });
});

describe("SHELL-4: the footer", () => {
  it("Lv, energy and health on the left, the launcher button, Peachies and the date on the right", async () => {
    await atStart();
    const f = footer();
    expect(within(f).getAllByRole("button").map((b) => b.getAttribute("aria-label"))).toEqual(["Open places"]);
    const [left, button, right] = Array.from(within(f).getByTestId("stats-row").children);
    expect(within(left as HTMLElement).getByRole("meter", { name: "Energy" })).toHaveTextContent("86/100");
    expect(within(left as HTMLElement).getByRole("meter", { name: "Health" })).toHaveTextContent("10/10");
    expect(button).toHaveAccessibleName("Open places");
    expect(button!.querySelector("img")?.getAttribute("src")).toBe("/icons/menu-crossroads.png");
    expect(await within(right as HTMLElement).findByTestId("hud-gold")).toHaveTextContent("564");
    expect(within(right as HTMLElement).getByTestId("game-date")).toHaveTextContent("Spring 11");
    expect(within(f).getByTestId("game-date")).toHaveAccessibleName("Spring 11, Year 1");
    expect(within(f).queryByRole("button", { name: "Home" })).not.toBeInTheDocument();
    expect(within(f).queryByRole("button", { name: "Bag" })).not.toBeInTheDocument();
    expect(shortDate({ dayCount: 119, year: 1, month: "winturr", day: 30 })).toBe("Winter 30");
  });

  it("in a battle only the stats show: no launcher button", async () => {
    await atStart({ battle: BATTLE });
    await userEvent.click(await screen.findByRole("button", { name: "Back to the battle" }));
    expect(within(bar()).getByRole("heading", { name: "Battle" })).toBeInTheDocument();
    expect(within(footer()).queryByRole("button")).not.toBeInTheDocument();
    expect(within(footer()).getByRole("meter", { name: "Energy" })).toBeInTheDocument();
    expect(screen.queryByTestId("launcher")).not.toBeInTheDocument();
    expect(within(bar()).queryByRole("button")).not.toBeInTheDocument();
  });

  it("SHELL-13: the row's cream runs on through the home-indicator inset, with no terracotta", () => {
    render(<AppShell menu={{ name: "Somewhere", bannerSrc: "/icons/menu-settings.png", player: {}, launcher: [] }}>x</AppShell>);
    const classes = footer().className.split(/\s+/);
    expect(classes).toContain("bg-card");
    expect(classes).toContain("pb-[env(safe-area-inset-bottom)]");
    expect(classes).not.toContain("bg-peach-600");
  });

  it("the shell without stats, Peachies or a date still has the launcher button", () => {
    render(<AppShell menu={{ name: "Somewhere", bannerSrc: "/icons/menu-settings.png", player: {}, launcher: [] }}>x</AppShell>);
    expect(within(footer()).queryByRole("meter")).not.toBeInTheDocument();
    expect(within(footer()).queryByTestId("game-date")).not.toBeInTheDocument();
    expect(within(footer()).getByRole("button", { name: "Open places" })).toBeInTheDocument();
  });
});

describe("SHELL-14: the launcher", () => {
  it("five sections of tiles, 3 per row, in order", async () => {
    await atStart({ barns: 1, coops: 1, kennels: 1, crafts: 1 });
    await userEvent.click(openButton());
    await waitFor(() => expect(within(launcher()).getByRole("region", { name: "Your farm" }).querySelectorAll("button")).toHaveLength(12));
    const l = launcher();
    expect(within(l).getAllByRole("heading").map((h) => h.textContent)).toEqual(["Activities", "Your farm", "Town", "You", "Miscellaneous"]);
    const tiles = (name: string) => within(within(l).getByRole("region", { name })).getAllByRole("button").map((b) => b.getAttribute("aria-label"));
    expect(tiles("Activities")).toEqual(["Go fishing", "Go mining", "Go foraging"]);
    expect(tiles("Your farm")).toEqual(["Farm", "Plots", "Barns", "Coops", "Kennels", "Workbench", "Kitchen", "Smelters", "Creamery", "Sleep", "Mail", "Calendar"]);
    expect(tiles("Town")).toEqual(["Off the Hook, Fishmonger", "Rock Bottom, Rocks & jewels", "Seed You Later, Seeds & crops", "Bone to Pick, Monster keepsakes", "All Together Now, Community center", "Nailed It, Carpenter", "The Moo-tique, Farm animals", "The Lucky Peach, Casino", "Join the Club, Guild hall", "Shelf Help, Library", "News Board, Jobs & updates"]);
    expect(tiles("You")).toEqual(["Profile", "Relationships", "Settings", "Bag", "Share", "Welcome"]);
    expect(tiles("Miscellaneous")).toEqual(["Dice", "Life Counter"]);
    expect(within(l).getAllByRole("list")[0]!.className).toContain("grid-cols-3");
  });

  it("TOWN-1: a Town tile shows the place and its little text, and tiles in a row are the same height", async () => {
    await atStart();
    await userEvent.click(openButton());
    const tile = within(launcher()).getByRole("button", { name: "Nailed It, Carpenter" });
    expect([...tile.querySelectorAll("span")].map((s) => s.textContent)).toEqual(["Nailed It", "Carpenter"]);
    expect(tile.parentElement!.className).toContain("flex"); // the tile stretches to its row
  });

  it("tiles' pictures: this season's places, the farm, the storefronts, the peach icon", async () => {
    await atStart({ month: "winturr" });
    await userEvent.click(openButton());
    const src = (name: string) => within(launcher()).getByRole("button", { name }).querySelector("img")?.getAttribute("src");
    expect(src("Go fishing")).toBe("/icons/menu-shiverdeep-pond.png");
    expect(src("Go mining")).toBe("/icons/menu-shiverrock-tunnel.png");
    expect(src("Go foraging")).toBe("/icons/menu-shiverpine-forest.png");
    expect(src("Farm")).toBe("/icons/farm-cottage.png");
    expect(src("Plots")).toBe("/icons/field-soil.png");
    expect(src("Off the Hook, Fishmonger")).toBe("/icons/shop-gill.png");
    expect(src("Welcome")).toBe("/icon-192.png");
  });

  it("the button opens and closes it; a tile goes there and closes it", async () => {
    await atStart();
    expect(screen.queryByRole("dialog", { name: "Places" })).not.toBeInTheDocument();
    await userEvent.click(openButton());
    expect(openButton()).toHaveAccessibleName("Close places");
    expect(openButton()).toHaveAttribute("aria-expanded", "true");
    await userEvent.click(openButton());
    expect(screen.queryByRole("dialog", { name: "Places" })).not.toBeInTheDocument();
    await openPlace("Go mining");
    expect(screen.queryByRole("dialog", { name: "Places" })).not.toBeInTheDocument();
    expect(within(bar()).getByRole("heading", { name: "Sproutstone Tunnel" })).toBeInTheDocument();
  });

  it("Escape closes it; other keys don't", async () => {
    await atStart();
    await userEvent.click(openButton());
    await userEvent.keyboard("a");
    expect(launcher()).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog", { name: "Places" })).not.toBeInTheDocument();
  });

  it.each([
    ["Go fishing", "Puddlewick Pond"],
    ["Go mining", "Sproutstone Tunnel"],
    ["Go foraging", "Blossomwood Grove"],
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

  it("in Winter the activities open Winter's places", async () => {
    await atStart({ month: "winturr" });
    await openPlace("Go mining");
    expect(within(bar()).getByRole("heading", { name: "Shiverrock Tunnel" })).toBeInTheDocument();
  });

  it("Sleep opens its own page from anywhere", async () => {
    await atStart();
    await openPlace("Go fishing");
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

describe("SHELL-17: only what Walter has built", () => {
  const farmTiles = () => within(within(launcher()).getByRole("region", { name: "Your farm" })).getAllByRole("button").map((b) => b.getAttribute("aria-label"));
  const settled = async () => {
    for (const path of ["barns", "coops", "dogs", "workbench", "kitchen", "smelters", "creameries"]) await waitFor(() => expect(fetch).toHaveBeenCalledWith(`/api/v1/me/${path}`, expect.anything()));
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
    expect(farmTiles()).toEqual(["Farm", "Plots", "Coops", "Workbench", "Kitchen", "Smelters", "Creamery", "Sleep", "Mail", "Calendar"]);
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
    expect(PAGES.info.parent).toBe("settings");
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
  it("the activity stage in the banner's place, then progress and actions", async () => {
    await atStart();
    await openPlace("Go mining");
    expect(screen.queryByTestId("location-banner")).not.toBeInTheDocument(); // SHELL-16
    const stage = screen.getByTestId("activity-stage");
    const button = screen.getByRole("button", { name: /Swing your pickaxe/ });
    expect(within(stage).getByRole("img", { name: /Tunnel$/ })).toHaveAttribute("src", expect.stringMatching(/^\/scenes\/.*-tunnel-1\.png$/));
    const progress = screen.getByRole("progressbar", { name: "Mining skill progress" });
    const actions = screen.getByLabelText("Activity actions");
    expect(stage.nextElementSibling).toContainElement(progress);
    expect(actions).toContainElement(button);
    expect(progress.compareDocumentPosition(actions)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(button.compareDocumentPosition(screen.getByTestId("carry"))).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });
});

// Bug 2026-12-19 (the user's recording): pages filled in after they opened. What the game already
// knows is read when it starts and shown the moment a page opens, then refreshed.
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
    await clickNow(within(launcher()).getByRole("button", { name: "Go mining" }));
    expect(screen.getByRole("button", { name: /Swing your pickaxe/ })).toBeEnabled();
    expect(screen.getByTestId("carry")).toHaveTextContent("Tool: Wooden Pickaxe");
  });

  it("the Bag opens with its items", async () => {
    await settled();
    await clickNow(within(launcher()).getByRole("button", { name: "Bag" }));
    expect(screen.getByRole("list", { name: "Your items" })).toBeInTheDocument();
  });
});
