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
    energy: 100,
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
  const stats = () => ({ energy: { current: s.energy, max: 100 }, health: { current: 10, max: 10 } });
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
        const pond = PONDS.find((p) => p.id === spotId)!;
        expect(pond.month).toBe(s.month);
        const roll = s.rolls[(s.casts - 1) % s.rolls.length]!;
        s.energy -= 10;
        const d6 = roll >= 51 ? s.d6s.shift() ?? 1 : null;
        const itemId = d6 === null ? null : d6 >= 5 ? pond.fish : "trout";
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
  await screen.findByRole("heading", { name: "Puddlewick Pond" });
  await waitFor(() => expect(fishButton()).toBeEnabled());
}

function reduceMotion(on: boolean) {
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: on && q.includes("reduce"), media: q, addEventListener() {}, removeEventListener() {} }));
}

describe("SHELL-14, GATHER-1: the Go fishing tile", () => {
  it("is first in Activities, with this season's pond picture, and opens it with no Back", async () => {
    fakeServer();
    await atCrossroads();
    await userEvent.click(screen.getByRole("button", { name: "Open The Crossroads" }));
    const tile = within(screen.getByRole("region", { name: "Activities" })).getAllByRole("button")[0]!;
    expect(tile).toHaveAccessibleName("Fishing");
    expect(tile.querySelector("img")?.getAttribute("src")).toBe("/icons/menu-puddlewick-pond.png");
    await userEvent.click(tile);
    expect(within(bar()).getByRole("heading", { name: "Puddlewick Pond" })).toBeInTheDocument();
    expect(within(bar()).queryByRole("button")).not.toBeInTheDocument();
  });
});

describe("ACT-1, ACT-2: the pond screen", () => {
  it("the pond on top, the Fish button with 10 energy", async () => {
    fakeServer();
    await atPond();
    const main = screen.getByRole("main");
    const pond = screen.getByTestId("activity-stage");
    expect(screen.queryByTestId("location-banner")).not.toBeInTheDocument(); // ACT-1: the stage is in its place
    expect(within(pond).getByRole("img", { name: "Puddlewick Pond" })).toHaveAttribute("src", "/scenes/puddlewick-pond-1.png");
    expect(screen.queryByTestId("scene-frame-2")).not.toBeInTheDocument();
    expect(pond.compareDocumentPosition(fishButton())).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(fishButton()).toHaveTextContent("10 energy");
    expect(fishButton().className).toContain("min-h-16");
    expect(main).toContainElement(fishButton());
  });
});

describe("ACT-4, GATHER-5: a cast", () => {
  // Changed 2026-12-18: no dice on screen. One rod cast (about a second), then only the result.
  it("casts the rod once, about a second, then shows the catch without numbers; energy drops by 10", async () => {
    reduceMotion(false);
    fakeServer({ rolls: [74], d6s: [3] });
    await atPond();
    const started = Date.now();
    await userEvent.click(fishButton());
    // docs/ux/design-system.md: the cast's own frames, not the item icon.
    expect(screen.getByTestId("motion")).toHaveAttribute("src", "/icons/anim-cast-1.png");
    expect(fishButton()).toBeDisabled();
    expect(fishButton()).toHaveTextContent("Casting…");
    expect(await screen.findByText("You caught a Trout!", {}, { timeout: 3000 })).toBeInTheDocument();
    expect(Date.now() - started).toBeGreaterThanOrEqual(MOTION_MS - 50);
    await waitFor(() => expect(screen.queryByTestId("motion")).not.toBeInTheDocument());
    // No dice and no numbers anywhere.
    expect(screen.getByRole("main").textContent).not.toMatch(/74|rolled|then 3/);
    expect(document.querySelector("img[src*='game-d']")).toBeNull();
    expect(screen.getByRole("status").querySelector("img")?.getAttribute("src")).toBe("/icons/item-trout.png");
    expect(screen.getByRole("meter", { name: "Energy" })).toHaveTextContent("90/100");
  });

  it("a miss says Nothing bit. Try again.", async () => {
    reduceMotion(true);
    fakeServer({ rolls: [50] });
    await atPond();
    await waitFor(() => expect(fishButton()).toBeEnabled());
    await userEvent.click(fishButton());
    expect(await screen.findByText("Nothing bit. Try again.")).toBeInTheDocument();
    expect(screen.getByRole("main").textContent).not.toContain("50");
    expect(screen.getByRole("meter", { name: "Energy" })).toHaveTextContent("90/100");
  });

  it("a second press while busy does nothing", async () => {
    reduceMotion(true);
    const server = fakeServer();
    await atPond();
    const button = fishButton();
    await userEvent.click(button);
    await userEvent.click(button);
    await screen.findByText("You caught a Trout!");
    expect(server.casts).toBe(1);
  });

  it("ACT-8: leaving mid-cast shows nothing later, and a failed cast shows the offline screen", async () => {
    reduceMotion(true);
    const server = fakeServer();
    await atPond();
    await userEvent.click(fishButton());
    await openPlace("Todos");
    await act(() => new Promise((r) => setTimeout(r, 2 * CALM_MS + 50)));
    expect(screen.queryByText("You caught a Trout!")).not.toBeInTheDocument();
    server.castAnswer = () => new Response("", { status: 500 });
    await openPlace("Fishing");
    await waitFor(() => expect(fishButton()).toBeEnabled());
    await userEvent.click(fishButton());
    expect(await screen.findByText("Can't reach the farm")).toBeInTheDocument();
  });
});

describe("ACT-6: too tired", () => {
  it("DS-20: under 10 energy the button opens the pop-up", async () => {
    fakeServer({ energy: 9 });
    await atCrossroads();
    await openPlace("Fishing");
    await waitFor(() => expect(fishButton()).toBeEnabled());
    await userEvent.click(fishButton());
    expect(screen.getByRole("dialog", { name: "Out of energy" })).toHaveTextContent("That takes 10 energy, and you have 9.");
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
    await waitFor(() => expect(screen.getByRole("meter", { name: "Energy" })).toHaveTextContent("0/100"));
    expect(fishButton()).toBeDisabled();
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
    await screen.findByText("You caught a Trout!");
    await waitFor(() => expect(fishButton()).toBeEnabled());
    await userEvent.click(fishButton());
    await screen.findByText("You caught a Bloom Bass!");
    await openPlace("Todos");
    await openPlace("Bag");
    const tiles = await screen.findAllByRole("listitem");
    expect(tiles.map((t) => t.textContent)).toEqual([
      expect.stringContaining("Fishing pole"),
      expect.stringContaining("Trout"),
      expect.stringContaining("Bloom Bass"),
    ]);
    // 021 AC-8: the seasonal fish come after Trout.
    expect(ITEMS.map((i) => i.id)).toEqual([
      "gold", "fishing-pole", "stone-fishing-pole", "copper-fishing-pole", "iron-fishing-pole", "gold-fishing-pole", "diamond-fishing-pole", "darksteel-fishing-pole", "mythreal-fishing-pole", "adamantine-fishing-pole", "necronium-fishing-pole", "trout", "bloom-bass", "sunburn-trout", "pumpkin-perch", "frostbite-flounder",
      // docs/design/gathering.md.
      "pickaxe", "stone-pickaxe", "copper-pickaxe", "iron-pickaxe", "gold-pickaxe", "diamond-pickaxe", "darksteel-pickaxe", "mythreal-pickaxe", "adamantine-pickaxe", "necronium-pickaxe", "stone", "coal", "copper-ore", "sand", "iron-ore", "gold-ore", "darksteel-ore", "mythreal-ore", "adamantine-ore", "necronium-ore", "copper-ingot", "iron-ingot", "gold-ingot", "darksteel-ingot", "mythreal-ingot", "adamantine-ingot", "necronium-ingot", "uncut-diamond", "uncut-bloomstone", "uncut-sunburst-ruby", "uncut-amberleaf", "uncut-frost-sapphire", "bloomstone", "sunburst-ruby", "amberleaf", "frost-sapphire",
      // docs/design/farming.md.
      "watering-can", "stone-watering-can", "copper-watering-can", "iron-watering-can", "gold-watering-can", "diamond-watering-can", "darksteel-watering-can", "mythreal-watering-can", "adamantine-watering-can", "necronium-watering-can", "strawberry-seeds", "peach-seeds", "pumpkin-seeds", "coffee-seeds", "thistle-seeds", "strawberry", "peach", "pumpkin", "coffee-beans", "thistle",
      // docs/design/gathering.md.
      "axe", "stone-axe", "copper-axe", "iron-axe", "gold-axe", "diamond-axe", "darksteel-axe", "mythreal-axe", "adamantine-axe", "necronium-axe", "oak-wood", "fairy-truffle", "golden-honeycomb", "royal-acorn", "frostcap-mushroom",
      // docs/design/town.md.
      "sword", "stone-sword", "copper-sword", "iron-sword", "gold-sword", "diamond-sword", "darksteel-sword", "mythreal-sword", "adamantine-sword", "necronium-sword",
      // docs/design/town.md.
      "bone", "serpent-scale", "tuft-of-fur",
      // docs/design/animals.md.
      "milk-pail", "stone-milk-pail", "copper-milk-pail", "iron-milk-pail", "gold-milk-pail", "diamond-milk-pail", "darksteel-milk-pail", "mythreal-milk-pail", "adamantine-milk-pail", "necronium-milk-pail", "feed", "milk",
      // docs/design/animals.md.
      "egg",
      "scrambled-eggs", "cooked-fish", "coffee",
      "honey", "mayonnaise", "cheese", "yogurt", // docs/design/creameries.md
    ]);
  });
});

describe("DS-12: Reduce Motion", () => {
  it("no ripple and no tumble; the result comes after a short pause", async () => {
    const css = readFileSync(path.join(import.meta.dirname, "../src/index.css"), "utf8");
    const calm = css.slice(css.indexOf("@media (prefers-reduced-motion: reduce)"));
    expect(calm).toMatch(/\.pond-ripple\s*{\s*animation: none;/);
    expect(CALM_MS).toBeLessThan(MOTION_MS);
    reduceMotion(true);
    fakeServer();
    await atPond();
    const started = Date.now();
    await userEvent.click(fishButton());
    expect(screen.queryByTestId("motion")).not.toBeInTheDocument(); // docs/ux/design-system.md: no frames play
    await screen.findByText("You caught a Trout!");
    expect(Date.now() - started).toBeLessThan(MOTION_MS);
  });
});

describe("DS-4: the pictures", () => {
  it("the icons are listed, the Trout pond's are gone, and each pond has two frames on disk", () => {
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
  it.each(["sprong", "soomer", "fumble", "winturr"] as const)("in %s, Go fishing opens Puddlewick Pond", async (month) => {
    fakeServer({ month });
    await atCrossroads();
    await openPlace("Fishing");
    expect(within(bar()).getByRole("heading", { name: "Puddlewick Pond" })).toBeInTheDocument();
    expect(pondMenu(POND).name).toBe("Puddlewick Pond");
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
