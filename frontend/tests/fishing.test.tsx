import { CLOTHES } from "@shared/avatar";
import { FISH } from "@shared/fish";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "../src/App";
import { CALM_MS, MOTION_MS } from "../src/components/ActivityScreen";
import { pondMenu } from "../src/menus";
import { PONDS, POND } from "@shared/ponds";
import { ALL_ICONS, SCENES } from "../src/icons";
import { ITEMS } from "@shared/items";
import { readFileSync, statSync } from "node:fs";
import path from "node:path";
import { openPlace } from "./helpers/nav";
import { setOn } from "../src/switches";

// Covers docs/design/gathering.md and
// 021-seasonal-ponds.md AC-1 and AC-7 to AC-9 (browser side). The rest is in backend/tests.

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));

afterEach(() => vi.useRealTimers());

type Server = {
  energy: number;
  items: { itemId: string; quantity: number }[];
  rolls: number[];
  /** The d6 on each catch, in order. */
  d6s: number[];
  month: string;
  casts: number;
  /** Answer casts with this instead (409s, failures). */
  castAnswer?: () => Response | Promise<Response>;
};

function fakeServer(start: Partial<Server> = {}): Server {
  const s: Server = {
    energy: 1000,
    items: [
      { itemId: "gold", quantity: 10 },
      { itemId: "fishing-pole", quantity: 1 },
    ],
    rolls: [74],
    d6s: [2],
    casts: 0,
    month: "sprong",
    ...start,
  };
  const stats = () => ({ energy: { current: s.energy, max: 1000 }, health: { current: 10, max: 10 } });
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      if (url === "/api/v1/me") return Response.json({ signedIn: true });
      if (url === "/api/v1/me/character")
        return Response.json({ character: { userName: "SunnyPeach42", iconId: "fox", stats: stats(), date: { dayCount: 0, year: 1, month: s.month, day: 1 } } });
      if (url === "/api/v1/me/farm") return Response.json({ farm: { name: "Bramble Farm", iconId: "cottage" } });
      if (url === "/api/v1/me/inventory") return Response.json({ items: s.items });
      if (url === "/api/v1/health") return Response.json({ ok: true, db: true });
      if (url === "/api/v1/me/fishing/casts" && init?.method === "POST") {
        s.casts++;
        if (s.castAnswer) return s.castAnswer();
        const { spotId } = JSON.parse(String(init.body)) as { spotId: string };
        expect(spotId).toBe(POND.id);
        const roll = s.rolls[(s.casts - 1) % s.rolls.length]!;
        s.energy -= 60;
        const d6 = roll >= 51 ? s.d6s.shift() ?? 1 : null;
        const itemId = d6 === null ? null : d6 >= 5 ? "bloom-bass" : "trout";
        if (itemId) {
          const t = s.items.find((i) => i.itemId === itemId);
          if (t) t.quantity++;
          else s.items.push({ itemId, quantity: 1 });
        }
        return Response.json({ roll, d6, catch: itemId ? { itemId, quantity: 1 } : null, stats: stats() });
      }
      throw new Error(`unexpected ${url}`);
    }),
  );
  return s;
}

const bar = () => screen.getByRole("banner");
const fishButton = () => screen.getByRole("button", { name: /Cast your line|Casting/ });

async function atCrossroads() {
  render(<App />);
  await screen.findByRole("heading", { name: "Todos" });
}

async function atPond() {
  await atCrossroads();
  await openPlace("Fishing");
  await screen.findByRole("heading", { name: "Lazy Lure Pond" });
  await waitFor(() => expect(fishButton()).toBeEnabled());
}

function reduceMotion(on: boolean) {
  setOn("calm", on);
}

describe("SHELL-14, GATHER-1: the Go fishing tile", () => {
  it("is first in Activities, with this season's pond picture, and opens it with no Back", async () => {
    fakeServer();
    await atCrossroads();
    await userEvent.click(screen.getByRole("button", { name: "Open The Crossroads" }));
    const tile = within(screen.getByRole("region", { name: "Activities" })).getAllByRole("button")[0]!;
    expect(tile).toHaveAccessibleName("Fishing");
    expect(tile.querySelector("img")?.getAttribute("src")).toBe("/icons/menu-fishing.png");
    await userEvent.click(tile);
    expect(within(bar()).getByRole("heading", { name: "Lazy Lure Pond" })).toBeInTheDocument();
    expect(within(bar()).queryByRole("button", { name: /^Back/ })).not.toBeInTheDocument();
  });
});

describe("ACT-1, ACT-2: the pond screen", () => {
  it("the pond on top, the Fish button with 60 energy", async () => {
    fakeServer();
    await atPond();
    const main = screen.getByRole("main");
    // ACT-1, SHELL-16: a banner like every page's, then the name; the tool waits in the button.
    const banner = screen.getByTestId("location-banner");
    expect(banner.querySelector("img")).toHaveAttribute("src", "/avatar/stages/fishing.webp");
    expect(banner.compareDocumentPosition(screen.getByRole("heading", { name: "Lazy Lure Pond" }))).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(within(fishButton()).getByTestId("swing")).toHaveAttribute("src", "/icons/anim-cast-1.png");
    expect(screen.getByTestId("latest-find")).toHaveTextContent("What you find shows up here.");
    expect(fishButton()).toHaveTextContent("60 energy");
    expect(fishButton().className).toContain("min-h-18");
    expect(main).toContainElement(fishButton());
  });
});

describe("ACT-4, GATHER-5: a cast", () => {
  // Changed 2026-12-18: no dice on screen. One rod cast (about a second), then only the result.
  it("casts the rod once, about a second, then shows the catch without numbers; energy drops by 60", async () => {
    reduceMotion(false);
    fakeServer({ rolls: [74], d6s: [3] });
    await atPond();
    const started = Date.now();
    await userEvent.click(fishButton());
    // docs/ux/design-system.md: the cast's own frames, not the item icon.
    await waitFor(() => expect(screen.getByTestId("swing")).toHaveAttribute("src", "/icons/anim-cast-2.png"));
    expect(fishButton()).toBeDisabled();
    expect(fishButton()).toHaveTextContent("Casting…");
    expect(await screen.findByText(/You caught a Trout!$/, {}, { timeout: 3000 })).toBeInTheDocument();
    expect(Date.now() - started).toBeGreaterThanOrEqual(MOTION_MS - 50);
    // No dice and no numbers anywhere.
    expect(screen.getByRole("main").textContent).not.toMatch(/74|rolled|then 3/);
    expect(document.querySelector("img[src*='game-d']")).toBeNull();
    expect(screen.getByTestId("latest-find").querySelector("img")?.getAttribute("src")).toBe("/icons/item-trout.png");
    expect(screen.getByRole("meter", { name: "Energy" })).toHaveTextContent(/^940$/);
  });

  it("a miss says so kindly", async () => {
    reduceMotion(true);
    fakeServer({ rolls: [50] });
    await atPond();
    await waitFor(() => expect(fishButton()).toBeEnabled());
    await userEvent.click(fishButton());
    expect(await screen.findByText(/^(Just a nibble\. It got away\.|The pond keeps its secrets for now\.|Only ripples this time\.)$/)).toBeInTheDocument();
    expect(screen.getByRole("main").textContent).not.toContain("50");
    expect(screen.getByRole("meter", { name: "Energy" })).toHaveTextContent(/^940$/);
  });

  it("a second press while busy does nothing", async () => {
    reduceMotion(true);
    const server = fakeServer();
    await atPond();
    const button = fishButton();
    await userEvent.click(button);
    await userEvent.click(button);
    await screen.findByText(/You caught a Trout!$/);
    expect(server.casts).toBe(1);
  });

  it("ACT-8: leaving mid-cast shows nothing later, and a failed cast shows the offline screen", async () => {
    reduceMotion(true);
    const server = fakeServer();
    await atPond();
    await userEvent.click(fishButton());
    await openPlace("Todos");
    await act(() => new Promise((r) => setTimeout(r, 2 * CALM_MS + 50)));
    expect(screen.queryByText(/You caught a Trout!$/)).not.toBeInTheDocument();
    server.castAnswer = () => new Response("", { status: 500 });
    await openPlace("Fishing");
    await waitFor(() => expect(fishButton()).toBeEnabled());
    await userEvent.click(fishButton());
    expect(await screen.findByText("Can't reach the farm")).toBeInTheDocument();
  });
});

describe("ACT-6: too tired", () => {
  it("DS-20: under 60 energy the button opens the pop-up", async () => {
    fakeServer({ energy: 50 });
    await atCrossroads();
    await openPlace("Fishing");
    await waitFor(() => expect(fishButton()).toBeEnabled());
    await userEvent.click(fishButton());
    expect(screen.getByRole("dialog", { name: "Out of energy" })).toHaveTextContent("That takes 60 energy, and you have 50.");
  });

  it("a 409 from the server shows the message and re-reads the character", async () => {
    reduceMotion(true);
    const server = fakeServer();
    await atPond();
    server.castAnswer = () => {
      server.energy = 0; // another cast took it
      return Response.json({ error: { code: "too_tired", message: "Too tired to fish. You need 8 energy." } }, { status: 409 });
    };
    await userEvent.click(fishButton());
    expect(await screen.findByText("Too tired to fish. You need 8 energy.")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("meter", { name: "Energy" })).toHaveTextContent(/^0$/));
  });
});

describe("ACT-6: no fishing pole", () => {
  it("the button is greyed out: You need a fishing pole.", async () => {
    fakeServer({ items: [{ itemId: "gold", quantity: 10 }] });
    await atCrossroads();
    await openPlace("Fishing");
    expect(await screen.findByText("You need a fishing pole. Gill Netter gives your first one free.")).toBeInTheDocument();
    expect(fishButton()).toBeDisabled();
  });

  it("a 409 no_fishing_pole shows the message", async () => {
    reduceMotion(true);
    const server = fakeServer();
    await atPond();
    server.castAnswer = () => {
      server.items = [];
      return Response.json({ error: { code: "no_fishing_pole", message: "You need a fishing pole." } }, { status: 409 });
    };
    await userEvent.click(fishButton());
    expect(await screen.findByText("You need a fishing pole.")).toBeInTheDocument();
    await waitFor(() => expect(fishButton()).toBeDisabled());
  });

  it("the pond screen goes offline if the backpack can't be read", async () => {
    const server = fakeServer();
    await atCrossroads();
    // docs/ux/app-shell.md: Go fishing opens the pond at once, so the failure is set up first.
    server.items = null as unknown as Server["items"];
    // Only the backpack fails: a one-time failure could go to a read the game's start is still making.
    const answer = vi.mocked(fetch).getMockImplementation()!;
    vi.mocked(fetch).mockImplementation(async (url, init) => (url === "/api/v1/me/inventory" ? new Response("", { status: 500 }) : answer(url, init)));
    await openPlace("Fishing");
    expect(await screen.findByText("Can't reach the farm")).toBeInTheDocument();
  });
});

describe("ITEM-1: the trout in the inventory", () => {
  it("shows after the Fishing pole", async () => {
    reduceMotion(true);
    fakeServer({ rolls: [88, 90], d6s: [1, 6] });
    await atPond();
    await userEvent.click(fishButton());
    await screen.findByText(/You caught a Trout!$/);
    await waitFor(() => expect(fishButton()).toBeEnabled());
    await userEvent.click(fishButton());
    await screen.findByText(/You caught a Bloom Bass!$/);
    await openPlace("Todos");
    await openPlace("Bag");
    const tiles = await screen.findAllByRole("listitem");
    expect(tiles.map((t) => t.querySelector("button")!.getAttribute("aria-label"))).toEqual([
      "Peachies, 10", // BAG-2
      expect.stringContaining("Fishing pole"),
      expect.stringContaining("Trout"),
      expect.stringContaining("Bloom Bass"),
    ]);
    // Commonest first (FISH-6).
    expect(ITEMS.map((i) => i.id)).toEqual([
      "gold", "fishing-pole", "stone-fishing-pole", "copper-fishing-pole", "iron-fishing-pole", "gold-fishing-pole", "diamond-fishing-pole", "darksteel-fishing-pole", "mythreal-fishing-pole", "adamantine-fishing-pole", "necronium-fishing-pole", ...FISH,
      // docs/design/gathering.md.
      "pickaxe", "stone-pickaxe", "copper-pickaxe", "iron-pickaxe", "gold-pickaxe", "diamond-pickaxe", "darksteel-pickaxe", "mythreal-pickaxe", "adamantine-pickaxe", "necronium-pickaxe", "stone", "coal", "copper-ore", "sand", "iron-ore", "gold-ore", "darksteel-ore", "mythreal-ore", "adamantine-ore", "necronium-ore", "copper-ingot", "iron-ingot", "gold-ingot", "darksteel-ingot", "mythreal-ingot", "adamantine-ingot", "necronium-ingot", "glass", "glass-bottle", "paper", "uncut-diamond", "diamond", "uncut-bloomstone", "uncut-sunburst-ruby", "uncut-amberleaf", "uncut-frost-sapphire", "bloomstone", "sunburst-ruby", "amberleaf", "frost-sapphire",
      // docs/design/farming.md.
      "watering-can", "stone-watering-can", "copper-watering-can", "iron-watering-can", "gold-watering-can", "diamond-watering-can", "darksteel-watering-can", "mythreal-watering-can", "adamantine-watering-can", "necronium-watering-can", "strawberry-seeds", "peach-seeds", "pumpkin-seeds", "coffee-seeds", "thistle-seeds", "strawberry", "peach", "pumpkin", "coffee-beans", "thistle",
      // docs/design/gathering.md.
      "axe", "stone-axe", "copper-axe", "iron-axe", "gold-axe", "diamond-axe", "darksteel-axe", "mythreal-axe", "adamantine-axe", "necronium-axe", "oak-wood", "maple-wood", "willow-wood", "cherry-wood", "wood-planks", "four-leaf-clover", "walnut", "owl-feather", "fairy-truffle", "golden-honeycomb", "royal-acorn", "frostcap-mushroom",
      // docs/design/town.md.
      "sword", "stone-sword", "copper-sword", "iron-sword", "gold-sword", "diamond-sword", "darksteel-sword", "mythreal-sword", "adamantine-sword", "necronium-sword",
      "stone-armor", "copper-armor", "iron-armor", "gold-armor", "diamond-armor", "darksteel-armor", "mythreal-armor", "adamantine-armor", "necronium-armor", // docs/design/combat.md
      // docs/design/town.md.
      "bone", "serpent-scale", "tuft-of-fur",
      "shed-snakeskin", "iron-heart", "ember-scale", "diamond-monocle", "cracked-helm", "velvet-cape", "spiked-shell", "cursed-crown",
      // docs/design/animals.md.
      "milk-pail", "stone-milk-pail", "copper-milk-pail", "iron-milk-pail", "gold-milk-pail", "diamond-milk-pail", "darksteel-milk-pail", "mythreal-milk-pail", "adamantine-milk-pail", "necronium-milk-pail", "feed", "milk",
      // docs/design/animals.md.
      "egg",
      "scrambled-eggs", "cooked-fish", "coffee",
      "honey", "mayonnaise", "cheese", "yogurt", // docs/design/creameries.md
      "health-potion", "firebolt-scroll", "efficiency-1", "efficiency-2", "efficiency-3", "luck-1", "luck-2", "luck-3", "unbreaking-1", "unbreaking-2", "unbreaking-3",
      ...["wisdom", "earth", "fire", "wind", "water"].flatMap((kind) => [1, 2, 3].map((t) => `${kind}-${t}`)), // docs/design/alchemy.md and magic.md
      ...CLOTHES.map(({ id }) => id), // docs/ux/avatar.md
    ]);
  });
});

describe("DS-12: Reduce Motion", () => {
  it("no ripple and no tumble; the result comes after a short pause", async () => {
    const css = readFileSync(path.join(import.meta.dirname, "../src/index.css"), "utf8");
    const calm = css.slice(css.indexOf("html.calm {"));
    expect(calm).toMatch(/\.pond-ripple\s*{\s*animation: none;/);
    expect(CALM_MS).toBeLessThan(MOTION_MS);
    reduceMotion(true);
    fakeServer();
    await atPond();
    const started = Date.now();
    await userEvent.click(fishButton());
    await screen.findByText(/You caught a Trout!$/);
    expect(Date.now() - started).toBeLessThan(MOTION_MS);
  });
});

describe("DS-4: the pictures", () => {
  it("the icons are listed, the Trout pond's are gone, and every pond's scenes are on disk", () => {
    expect(ALL_ICONS).toEqual(
      expect.arrayContaining([
        "menu-fishing",
        "item-trout",
        ...PONDS.map((p) => `menu-${p.id}`),
        ...PONDS.map((p) => `item-${p.fish}`),
      ]),
    );
    expect(ALL_ICONS).not.toContain("menu-trout-pond");
    // No dice pictures any more (2026-12-18).
    expect(ALL_ICONS.filter((id) => id === "game-d10" || id === "game-d6")).toEqual([]);
    expect(SCENES).toContain(`${POND.id}-1`);
    expect(SCENES).toEqual(expect.arrayContaining(PONDS.flatMap((p) => [`${p.id}-1`, `${p.id}-2`])));
    for (const id of SCENES.filter((s) => s.includes("pond"))) {
      const file = path.join(import.meta.dirname, `../public/scenes/${id}.png`);
      expect(statSync(file).size).toBeLessThan(40_000);
      const png = readFileSync(file);
      expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([256, 240]); // painted scenes since 2026-12-18
    }
  });
});

describe("GATHER-1: one pond all year", () => {
  it.each(["sprong", "soomer", "fumble", "winturr"] as const)("in %s, Go fishing opens Lazy Lure Pond", async (month) => {
    fakeServer({ month });
    await atCrossroads();
    await openPlace("Fishing");
    expect(within(bar()).getByRole("heading", { name: "Lazy Lure Pond" })).toBeInTheDocument();
    expect(pondMenu(POND).name).toBe("Lazy Lure Pond");
  });

  it("a refusal shows the server's message", async () => {
    reduceMotion(true);
    const server = fakeServer();
    await atPond();
    server.castAnswer = () => Response.json({ error: { code: "out_of_season", message: "This pond is closed until Spring." } }, { status: 409 });
    await userEvent.click(fishButton());
    expect(await screen.findByText("This pond is closed until Spring.")).toBeInTheDocument();
  });
});
