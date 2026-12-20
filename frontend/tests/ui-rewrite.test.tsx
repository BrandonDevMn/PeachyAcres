import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Battle, FieldSlot } from "@shared/types";
import { plotsOf } from "./helpers/fakePlots";
import App from "../src/App";
import AppShell, { shortDate } from "../src/components/AppShell";
import MenuItemRow from "../src/components/MenuItemRow";
import { PAGES } from "../src/menus";

// Covers docs/specs/052-ui-rewrite.md, AC-1 to AC-8.

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));

const BATTLE: Battle = { id: "b1", enemy: "sasquatch", placeId: "blossomwood-grove", enemyHp: 6, enemyHpMax: 6, turn: 0, status: "active" };
const LETTER = { id: "l1", place: 1, tier: 2, itemId: "gold-medal-2", quantity: 1, weekStart: 0 };
const slot = (n: number, over: Partial<FieldSlot> = {}): FieldSlot => ({ slot: n, crop: null, wateredDays: 0, wateredToday: false, ripe: false, ...over });
const field = (...slots: FieldSlot[]) => Array.from({ length: 10 }, (_, i) => slots.find((s) => s.slot === i + 1) ?? slot(i + 1));

function server({ admin = false, letters = [] as (typeof LETTER)[], battle = null as Battle | null, slots = field(), month = "sprong", barns = 0, coops = 0 } = {}) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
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
      if (url === "/api/v1/health") return Response.json({ ok: true, db: true });
      if (url === "/api/v1/me/inventory") return Response.json({ items: [{ itemId: "gold", quantity: 564 }, { itemId: "pickaxe", quantity: 1 }] });
      if (url === "/api/v1/me/plots") return Response.json(plotsOf(slots));
      if (url === "/api/v1/me/mail") return Response.json({ letters });
      if (url === "/api/v1/me/battle") return Response.json({ battle });
      if (url === "/api/v1/me/barns") return Response.json({ barns: Array.from({ length: barns }, (_, i) => ({ n: i + 1 })) });
      if (url === "/api/v1/me/coops") return Response.json({ coops: Array.from({ length: coops }, (_, i) => ({ n: i + 1 })) });
      throw new Error(`unexpected ${url}`);
    }),
  );
}

afterEach(() => vi.unstubAllGlobals());

const bar = () => screen.getByRole("banner");
const footer = () => screen.getByRole("contentinfo");

async function atCrossroads(opts: Parameters<typeof server>[0] = {}) {
  server(opts);
  render(<App />);
  await screen.findByRole("heading", { name: "Crossroads" });
}

async function openMenu() {
  await userEvent.click(within(bar()).getByRole("button", { name: "Menu" }));
  return screen.getByRole("navigation", { name: "Menu" });
}

describe("SHELL-2: the top bar is one row", () => {
  it("☰ on the Crossroads, the centred name and ⓘ; no date, Gold or stats", async () => {
    await atCrossroads();
    const top = within(bar()).getByTestId("top-bar");
    const buttons = within(top).getAllByRole("button");
    expect(buttons.map((b) => b.getAttribute("aria-label"))).toEqual(["Menu", "About the Crossroads"]);
    expect(within(top).getByRole("heading", { name: "Crossroads" }).className).toContain("text-center");
    expect(within(bar()).queryByTestId("game-date")).not.toBeInTheDocument();
    expect(within(bar()).queryByTestId("hud-gold")).not.toBeInTheDocument();
    expect(within(bar()).queryByRole("meter")).not.toBeInTheDocument();
  });

  it("Back instead of ☰ on a deeper page", async () => {
    await atCrossroads();
    await userEvent.click(screen.getByRole("button", { name: "Go to Peachyville" }));
    const buttons = within(bar()).getAllByRole("button");
    expect(buttons.map((b) => b.getAttribute("aria-label"))).toEqual(["Back to the Crossroads", "About Peachyville"]);
    expect(buttons[0]).toHaveTextContent("‹Back");
  });
});

describe("SHELL-4: the footer", () => {
  it("Home, energy, health, Gold, the date and Bag; no tab bar", async () => {
    await atCrossroads();
    const f = footer();
    const buttons = within(f).getAllByRole("button");
    expect(buttons.map((b) => b.getAttribute("aria-label"))).toEqual(["Home", "Bag"]);
    expect(within(f).getByRole("meter", { name: "Energy" })).toHaveTextContent("86/100");
    expect(within(f).getByRole("meter", { name: "Health" })).toHaveTextContent("10/10");
    expect(await within(f).findByTestId("hud-gold")).toHaveTextContent("564");
    expect(within(f).getByTestId("game-date")).toHaveTextContent("Spring 11");
    expect(within(f).getByTestId("game-date")).toHaveAccessibleName("Spring 11, Year 1");
    expect(screen.queryByRole("navigation", { name: "Tabs" })).not.toBeInTheDocument();
    expect(shortDate({ dayCount: 119, year: 1, month: "winturr", day: 30 })).toBe("Winter 30");
  });

  it("Bag opens the Bag and Home comes back", async () => {
    await atCrossroads();
    await userEvent.click(within(footer()).getByRole("button", { name: "Bag" }));
    expect(within(bar()).getByRole("heading", { name: "Inventory" })).toBeInTheDocument();
    await userEvent.click(within(footer()).getByRole("button", { name: "Home" }));
    expect(within(bar()).getByRole("heading", { name: "Crossroads" })).toBeInTheDocument();
  });

  it("in a battle only the stats show: no Home, Bag or ☰", async () => {
    await atCrossroads({ battle: BATTLE });
    await userEvent.click(await screen.findByRole("button", { name: "Back to the battle" }));
    expect(within(bar()).getByRole("heading", { name: "Battle" })).toBeInTheDocument();
    expect(within(footer()).queryByRole("button")).not.toBeInTheDocument();
    expect(within(footer()).getByRole("meter", { name: "Energy" })).toBeInTheDocument();
    expect(within(bar()).queryByRole("button", { name: "Menu" })).not.toBeInTheDocument();
    expect(within(bar()).queryByRole("button", { name: /Back to/ })).not.toBeInTheDocument();
  });

  it("the shell without stats, Gold or a date still has Home and Bag", () => {
    const home = vi.fn();
    render(
      <AppShell menu={{ name: "Somewhere", info: { title: "S", text: "S.", label: "About it" }, player: {}, footer: { onHome: home, onBag: () => {} } }}>
        x
      </AppShell>,
    );
    expect(within(footer()).queryByRole("meter")).not.toBeInTheDocument();
    expect(within(footer()).queryByTestId("game-date")).not.toBeInTheDocument();
    expect(within(bar()).queryByRole("button", { name: "Menu" })).not.toBeInTheDocument();
  });
});

describe("SHELL-9: each page keeps its scroll position", () => {
  it("leaving a page remembers how far down it was; coming back puts it there", () => {
    const page = (key: string) => (
      <AppShell menu={{ name: key, info: { title: key, text: ".", label: "About it" }, player: {}, scrollKey: key }}>x</AppShell>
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
});

describe("SHELL-5: the ☰ menu", () => {
  it("lists every place and page; a row goes there and closes it", async () => {
    await atCrossroads();
    const nav = await openMenu();
    expect(within(bar()).getByRole("button", { name: "Menu" })).toHaveAttribute("aria-expanded", "true");
    expect(within(nav).getAllByRole("button").map((b) => b.getAttribute("aria-label") ?? b.textContent)).toEqual([
      "Close",
      "Home",
      "Your farm",
      "Peachyville",
      "Go fishing",
      "Go mining",
      "The Woods",
      "Bag",
      "Mailbox",
      "You",
      "Settings",
    ]);
    expect(nav.className).toContain("translate-x-0");
    await userEvent.click(within(nav).getByRole("button", { name: "Go mining" }));
    expect(screen.queryByRole("navigation", { name: "Menu" })).not.toBeInTheDocument();
    expect(within(bar()).getByRole("heading", { name: "Sproutstone Tunnel" })).toBeInTheDocument();
  });

  it.each([
    ["Your farm", "Wren Farm"],
    ["Peachyville", "Peachyville"],
    ["Go fishing", "Puddlewick Pond"],
    ["The Woods", "Blossomwood Grove"],
    ["Bag", "Inventory"],
    ["Mailbox", "Mailbox"],
    ["You", "WrenPeach4"],
    ["Settings", "Settings"],
  ])("%s opens %s", async (row, title) => {
    await atCrossroads();
    const nav = await openMenu();
    await userEvent.click(within(nav).getByRole("button", { name: row }));
    expect(within(bar()).getByRole("heading", { name: title })).toBeInTheDocument();
  });

  it("Home keeps you on the Crossroads", async () => {
    await atCrossroads();
    await userEvent.click(within(await openMenu()).getByRole("button", { name: "Home" }));
    expect(within(bar()).getByRole("heading", { name: "Crossroads" })).toBeInTheDocument();
  });

  it("Admin only for admins; the letter count on Mailbox", async () => {
    await atCrossroads({ admin: true, letters: [LETTER, { ...LETTER, id: "l2" }] });
    await waitFor(() => expect(screen.getByTestId("row-badge")).toHaveTextContent("2"));
    const nav = await openMenu();
    expect(within(nav).getByTestId("badge-mailbox")).toHaveTextContent("2");
    expect(within(nav).getByRole("button", { name: /Mailbox/ })).toHaveTextContent("2 new letters");
    await userEvent.click(within(nav).getByRole("button", { name: "Admin" }));
    expect(within(bar()).getByRole("heading", { name: "Admin" })).toBeInTheDocument();
  });

  it("one letter reads as one", async () => {
    await atCrossroads({ letters: [LETTER] });
    await waitFor(() => expect(screen.getByTestId("row-badge")).toHaveTextContent("1"));
    const nav = await openMenu();
    expect(within(nav).getByRole("button", { name: /Mailbox/ })).toHaveTextContent(/1 new letter$/);
    expect(within(nav).queryByRole("button", { name: "Admin" })).not.toBeInTheDocument();
  });

  it("the backdrop, ✕ and Escape close it; other keys don't", async () => {
    await atCrossroads();
    await openMenu();
    await userEvent.click(screen.getByTestId("nav-backdrop"));
    expect(screen.queryByRole("navigation", { name: "Menu" })).not.toBeInTheDocument();
    await openMenu();
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("navigation", { name: "Menu" })).not.toBeInTheDocument();
    await openMenu();
    await userEvent.keyboard("a");
    expect(screen.getByRole("navigation", { name: "Menu" })).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("navigation", { name: "Menu" })).not.toBeInTheDocument();
  });
});

describe("SHELL-1, SHELL-6: Back goes to the parent", () => {
  it("the farm, pond, tunnel, woodland, Bag and You page belong to the Crossroads", () => {
    for (const page of ["farm", "pond", "tunnel", "woodland", "inventory", "player", "peachyville"] as const) expect(PAGES[page].parent).toBe("crossroads");
    expect(PAGES.crossroads.parent).toBeUndefined();
    expect(PAGES.battle.parent).toBeUndefined();
    expect(PAGES.gill.parent).toBe("peachyville");
    expect(PAGES.plot.parent).toBe("plots");
  });

  it("from the farm, Back goes home", async () => {
    await atCrossroads();
    await userEvent.click(screen.getByRole("button", { name: "Go to Wren Farm" }));
    await userEvent.click(within(bar()).getByRole("button", { name: "Back to the Crossroads" }));
    expect(within(bar()).getByRole("heading", { name: "Crossroads" })).toBeInTheDocument();
  });
});

describe("SHELL-7: no in-between pages", () => {
  it.each([
    ["Go fishing", "Puddlewick Pond"],
    ["Go mining", "Sproutstone Tunnel"],
    ["Go to The Woods", "Blossomwood Grove"],
  ])("%s opens %s", async (row, place) => {
    await atCrossroads();
    await userEvent.click(screen.getByRole("button", { name: row }));
    expect(within(bar()).getByRole("heading", { name: place })).toBeInTheDocument();
  });

  it("in Winter they open Winter's places", async () => {
    await atCrossroads({ month: "winturr" });
    await userEvent.click(screen.getByRole("button", { name: "Go mining" }));
    expect(within(bar()).getByRole("heading", { name: "Shiverrock Tunnel" })).toBeInTheDocument();
  });
});

describe("SHELL-7: the Crossroads is a list of places", () => {
  it("five rows with real status, and no wordmark, greeting or Today panel", async () => {
    await atCrossroads({ slots: field(slot(1, { crop: "strawberry", ripe: true }), slot(2, { crop: "strawberry", ripe: true })) });
    const rows = within(screen.getByRole("list", { name: "Paths" })).getAllByRole("button");
    expect(rows.map((r) => r.getAttribute("aria-label"))).toEqual(["Go to Wren Farm", "Go to Peachyville", "Go fishing", "Go mining", "Go to The Woods"]);
    await waitFor(() => expect(rows[0]).toHaveAccessibleDescription("2 crops ready"));
    expect(rows[0]).toHaveTextContent("Your farm");
    expect(rows[2]).toHaveAccessibleDescription("Puddlewick Pond");
    expect(rows[3]).toHaveAccessibleDescription("Sproutstone Tunnel");
    expect(rows[4]).toHaveAccessibleDescription("Blossomwood Grove");
    expect(screen.queryByTestId("wordmark")).not.toBeInTheDocument();
    expect(screen.queryByText("Good morning, farmer!")).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Today on the farm" })).not.toBeInTheDocument();
  });

  it("Winter says the farm is frozen; letters show on the farm row", async () => {
    await atCrossroads({ month: "winturr", letters: [LETTER] });
    const farm = screen.getByRole("button", { name: "Go to Wren Farm" });
    await waitFor(() => expect(farm).toHaveAccessibleDescription("Frozen for Winter, 1 new letter"));
    expect(within(farm).getByTestId("row-badge")).toHaveTextContent("1");
  });
});

describe("ACT-1, ACT-2: action screens", () => {
  it("a 120 pt banner with the button right under it, then the goes left and the bag", async () => {
    await atCrossroads();
    await userEvent.click(screen.getByRole("button", { name: "Go mining" }));
    const scene = screen.getByTestId("scene");
    expect(scene.className).toContain("h-[120px]");
    const button = screen.getByRole("button", { name: /Swing your pickaxe/ });
    expect(scene.nextElementSibling).toBe(button);
    expect(button.nextElementSibling).toHaveTextContent("8 swings left today");
    expect(button.compareDocumentPosition(screen.getByTestId("carry"))).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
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

// Bug 2026-12-19 (the user's recording): pages filled in after they opened. What the game already
// knows is read once on the Crossroads and shown the moment a page opens, then refreshed.
describe("SHELL-10: no pop-in", () => {
  async function settled(opts: Parameters<typeof server>[0] = {}) {
    await atCrossroads(opts);
    await waitFor(() => expect(fetch).toHaveBeenCalledWith("/api/v1/me/coops", expect.anything()));
    await act(() => new Promise((r) => setTimeout(r, 20)));
  }
  const clickNow = (el: HTMLElement) => act(() => el.click());

  it("the farm opens with its Barns and Coops rows and the plots' status", async () => {
    await settled({ barns: 1, coops: 2, slots: field(slot(1, { crop: "strawberry", ripe: true })) });
    await clickNow(screen.getByRole("button", { name: "Go to Wren Farm" }));
    const rows = within(screen.getByRole("list", { name: "Farm" })).getAllByRole("button");
    expect(rows.map((r) => r.querySelector(".font-bold")?.textContent)).toEqual(["Plots", "Barns", "Coops", "Sleep", "Mailbox"]);
    expect(rows[0]).toHaveTextContent("1 ripe");
    expect(rows[2]).toHaveTextContent("2 coops");
  });

  it("an action screen opens with the tool, the bag and the button ready", async () => {
    await settled();
    await clickNow(screen.getByRole("button", { name: "Go mining" }));
    expect(screen.getByRole("button", { name: /Swing your pickaxe/ })).toBeEnabled();
    expect(screen.getByTestId("carry")).toHaveTextContent("Tool: Pickaxe");
  });

  it("the Bag opens with its items", async () => {
    await settled();
    await clickNow(within(footer()).getByRole("button", { name: "Bag" }));
    expect(screen.getByRole("list", { name: "Your items" })).toBeInTheDocument();
  });

  it("the menu is drawn before it opens, hidden and out of reach", async () => {
    await settled();
    const nav = document.querySelector("nav[aria-label='Menu']")!;
    expect(nav).not.toBeNull();
    expect(nav.closest("[aria-hidden='true']")).not.toBeNull();
    expect(screen.queryByRole("navigation", { name: "Menu" })).not.toBeInTheDocument();
  });

  it("SHELL-9: the page's name shows at once, without a fade", async () => {
    await settled();
    expect(within(bar()).getByRole("heading").className).not.toContain("title-fade");
  });
});
