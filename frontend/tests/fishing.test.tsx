import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "../src/App";
import { CALM_MS, MOTION_MS } from "../src/components/ActivityScreen";
import { FISHING, pondMenu } from "../src/menus";
import { PONDS, pondFor } from "@shared/ponds";
import { ALL_ICONS, SCENES } from "../src/icons";
import { ITEMS } from "@shared/items";
import { readFileSync, statSync } from "node:fs";
import path from "node:path";

// Covers docs/specs/020-fishing.md AC-1, AC-2, AC-5, AC-6, AC-8, AC-9, AC-11 and AC-12 and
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
  await screen.findByRole("heading", { name: "Crossroads" });
}

async function atPond() {
  await atCrossroads();
  await userEvent.click(screen.getByRole("button", { name: /Go fishing/ }));
  await userEvent.click(await screen.findByRole("button", { name: /Puddlewick Pond/ }));
  await screen.findByRole("heading", { name: "Puddlewick Pond" });
  await waitFor(() => expect(fishButton()).toBeEnabled());
}

function reduceMotion(on: boolean) {
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: on && q.includes("reduce"), media: q, addEventListener() {}, removeEventListener() {} }));
}

describe("AC-1: the Go fishing path", () => {
  it("comes after Peachyville and opens the spots menu: icon, pop-up, back row, Trout pond", async () => {
    fakeServer();
    await atCrossroads();
    const rows = within(screen.getByRole("list", { name: "Paths" })).getAllByRole("button");
    // Third, after Peachyville (Go mining came fourth in spec 025).
    const row = rows[2]!;
    expect(row).toHaveAccessibleName("Go fishing");
    expect(row).toHaveAccessibleDescription("Puddlewick Pond"); // spec 031: this season's pond
    expect(row.querySelector("img")?.getAttribute("src")).toBe("/icons/menu-fishing.png");
    await userEvent.click(row);
    expect(within(bar()).getByRole("heading", { name: "Go fishing" })).toBeInTheDocument();
    await userEvent.click(within(bar()).getByRole("button", { name: "About fishing" }));
    expect(screen.getByRole("dialog", { name: "Go fishing" })).toHaveTextContent(FISHING.info);
    expect(FISHING.info).toBe(
      "Each season has its own pond, with trout and one fish you can only catch there. Each cast costs 10 energy, and you need a fishing pole.",
    );
    await userEvent.click(screen.getByRole("button", { name: "Got it" }));
    const main = screen.getByRole("main");
    expect(within(bar()).getAllByRole("button")[0]).toBe(within(bar()).getByRole("button", { name: "Back to the Crossroads" }));
    // Spec 021 AC-1: only this season's pond.
    const spots = within(screen.getByRole("list", { name: "Fishing spots" })).getAllByRole("button");
    expect(spots).toHaveLength(1);
    expect(spots[0]).toHaveTextContent("Puddlewick Pond");
    expect(spots[0]).toHaveTextContent("Spring rain and lily blossoms");
    expect(spots[0]!.querySelector("img")?.getAttribute("src")).toBe("/icons/menu-puddlewick-pond.png");
    expect(screen.getByText("A new pond opens each season.")).toBeInTheDocument();
  });
});

describe("AC-2: the pond screen", () => {
  it("back row to Go fishing, the pond on top, the Fish button with 10 energy, the pop-up", async () => {
    fakeServer();
    await atPond();
    const main = screen.getByRole("main");
    const back = within(bar()).getByRole("button", { name: "Back to Go fishing" });
    expect(within(bar()).getAllByRole("button")[0]).toBe(back);
    const pond = screen.getByTestId("scene");
    expect(pond.className).toContain("h-[40vh]");
    expect(within(pond).getByRole("img", { name: "Puddlewick Pond" })).toHaveAttribute("src", "/scenes/puddlewick-pond-1.png");
    expect(screen.getByTestId("scene-frame-2")).toHaveAttribute("src", "/scenes/puddlewick-pond-2.png");
    expect(pond.compareDocumentPosition(fishButton())).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(fishButton()).toHaveTextContent("10 energy");
    expect(fishButton().className).toContain("min-h-11");
    await userEvent.click(within(bar()).getByRole("button", { name: "About Puddlewick Pond" }));
    expect(screen.getByRole("dialog", { name: "Puddlewick Pond" })).toHaveTextContent(
      "Cast a line for 10 energy. Roll 51 or higher to catch a fish: usually a trout, sometimes a Bloom Bass.",
    );
    await userEvent.click(screen.getByRole("button", { name: "Got it" }));
    await userEvent.click(back);
    expect(await screen.findByRole("list", { name: "Fishing spots" })).toBeInTheDocument();
  });
});

describe("AC-8: a cast", () => {
  // Changed 2026-12-18: no dice on screen. One rod cast (about a second), then only the result.
  it("casts the rod once, about a second, then shows the catch without numbers; energy drops by 10", async () => {
    reduceMotion(false);
    fakeServer({ rolls: [74], d6s: [3] });
    await atPond();
    const started = Date.now();
    await userEvent.click(fishButton());
    // Spec 028: the cast's own frames, not the item icon.
    expect(screen.getByTestId("motion")).toHaveAttribute("src", "/icons/anim-cast-1.png");
    expect(fishButton()).toBeDisabled();
    expect(fishButton()).toHaveTextContent("Casting…");
    expect(await screen.findByText("You caught a Trout!", {}, { timeout: 3000 })).toBeInTheDocument();
    expect(Date.now() - started).toBeGreaterThanOrEqual(MOTION_MS - 50);
    expect(screen.queryByTestId("motion")).not.toBeInTheDocument();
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

  it("leaving mid-cast shows nothing later, and a failed cast shows the offline screen", async () => {
    reduceMotion(true);
    const server = fakeServer();
    await atPond();
    await userEvent.click(fishButton());
    await userEvent.click(screen.getByRole("button", { name: "Back to Go fishing" }));
    await act(() => new Promise((r) => setTimeout(r, 2 * CALM_MS + 50)));
    expect(screen.queryByText("You caught a Trout!")).not.toBeInTheDocument();
    server.castAnswer = () => new Response("", { status: 500 });
    await userEvent.click(screen.getByRole("button", { name: /Puddlewick Pond/ }));
    await waitFor(() => expect(fishButton()).toBeEnabled());
    await userEvent.click(fishButton());
    expect(await screen.findByText("Can't reach the farm")).toBeInTheDocument();
  });
});

describe("AC-5: too tired", () => {
  it("under 10 energy the button is greyed out with the reason", async () => {
    fakeServer({ energy: 9 });
    await atCrossroads();
    await userEvent.click(screen.getByRole("button", { name: /Go fishing/ }));
    await userEvent.click(await screen.findByRole("button", { name: /Puddlewick Pond/ }));
    expect(await screen.findByText("You're out of energy. Sleep at your farm to fill it up.")).toBeInTheDocument();
    expect(fishButton()).toBeDisabled();
  });

  it("a 409 from the server shows the message and re-reads the character", async () => {
    reduceMotion(true);
    const server = fakeServer();
    await atPond();
    server.castAnswer = () => {
      server.energy = 0; // another cast took it
      return Response.json({ error: { code: "too_tired", message: "Too tired to fish. You need 10 energy." } }, { status: 409 });
    };
    await userEvent.click(fishButton());
    expect(await screen.findByText("Too tired to fish. You need 10 energy.")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("meter", { name: "Energy" })).toHaveTextContent("0/100"));
    expect(fishButton()).toBeDisabled();
  });
});

describe("AC-6: no fishing pole", () => {
  it("the button is greyed out: You need a fishing pole.", async () => {
    fakeServer({ items: [{ itemId: "gold", quantity: 10 }] });
    await atCrossroads();
    await userEvent.click(screen.getByRole("button", { name: /Go fishing/ }));
    await userEvent.click(await screen.findByRole("button", { name: /Puddlewick Pond/ }));
    expect(await screen.findByText("You need a fishing pole. Gill McReel gives your first one free.")).toBeInTheDocument();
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
    await userEvent.click(screen.getByRole("button", { name: /Go fishing/ }));
    server.items = null as unknown as Server["items"];
    vi.mocked(fetch).mockImplementationOnce(async () => new Response("", { status: 500 }));
    await userEvent.click(await screen.findByRole("button", { name: /Puddlewick Pond/ }));
    expect(await screen.findByText("Can't reach the farm")).toBeInTheDocument();
  });
});

describe("AC-9: the trout in the inventory", () => {
  it("shows after the Fishing pole", async () => {
    reduceMotion(true);
    fakeServer({ rolls: [88, 90], d6s: [1, 6] });
    await atPond();
    await userEvent.click(fishButton());
    await screen.findByText("You caught a Trout!");
    await userEvent.click(fishButton());
    await screen.findByText("You caught a Bloom Bass!");
    // Spec 031: the pond hides the tabs, so back to Go fishing first, then the Bag tab.
    await userEvent.click(screen.getByRole("button", { name: "Back to Go fishing" }));
    await userEvent.click(screen.getByRole("button", { name: "Bag" }));
    const tiles = await screen.findAllByRole("listitem");
    expect(tiles.map((t) => t.textContent)).toEqual([
      expect.stringContaining("Fishing pole"),
      expect.stringContaining("Trout"),
      expect.stringContaining("Bloom Bass"),
    ]);
    // 021 AC-8: the seasonal fish come after Trout.
    expect(ITEMS.map((i) => i.id)).toEqual([
      "gold", "fishing-pole", "trout", "bloom-bass", "sunburn-trout", "pumpkin-perch", "frostbite-flounder",
      // Spec 025.
      "pickaxe", "stone", "bloomstone", "sunburst-ruby", "amberleaf", "frost-sapphire",
      // Spec 029.
      "watering-can", "strawberry-seeds", "peach-seeds", "pumpkin-seeds", "strawberry", "peach", "pumpkin",
      // Spec 037.
      "axe", "oak-wood", "fairy-truffle", "golden-honeycomb", "royal-acorn", "frostcap-mushroom",
      // Spec 041.
      "sword",
      // Spec 040.
      "bone", "serpent-scale", "tuft-of-fur",
      // Spec 048.
      "milk-pail", "feed", "milk",
      // Spec 050.
      "egg",
    ]);
  });
});

describe("AC-11: Reduce Motion", () => {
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
    expect(screen.queryByTestId("motion")).not.toBeInTheDocument(); // spec 028: no frames play
    await screen.findByText("You caught a Trout!");
    expect(Date.now() - started).toBeLessThan(MOTION_MS);
  });
});

describe("AC-12: the pictures", () => {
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

describe("021 AC-1: the pond follows the season", () => {
  it.each(PONDS.map((p) => [p.month, p.name, p.line] as const))("in %s, Go fishing lists %s", async (month, name, line) => {
    fakeServer({ month });
    await atCrossroads();
    await userEvent.click(screen.getByRole("button", { name: /Go fishing/ }));
    const spots = within(await screen.findByRole("list", { name: "Fishing spots" })).getAllByRole("button");
    expect(spots).toHaveLength(1);
    expect(spots[0]).toHaveTextContent(name);
    expect(spots[0]).toHaveTextContent(line);
  });

  it("each pond's own fish, its name and pop-up", async () => {
    reduceMotion(true);
    fakeServer({ month: "winturr", rolls: [97], d6s: [6] });
    await atCrossroads();
    await userEvent.click(screen.getByRole("button", { name: /Go fishing/ }));
    await userEvent.click(await screen.findByRole("button", { name: /Shiverdeep Pond/ }));
    await waitFor(() => expect(fishButton()).toBeEnabled());
    await userEvent.click(fishButton());
    expect(await screen.findByText("You caught a Frostbite Flounder!")).toBeInTheDocument();
    expect(screen.getByRole("status").querySelector("img")?.getAttribute("src")).toBe("/icons/item-frostbite-flounder.png");
    expect(pondMenu(pondFor("fumble")).info.info).toBe(
      "Cast a line for 10 energy. Roll 51 or higher to catch a fish: usually a trout, sometimes a Pumpkin Perch.",
    );
  });

  it("an out-of-season answer shows its message", async () => {
    reduceMotion(true);
    const server = fakeServer();
    await atPond();
    server.castAnswer = () => Response.json({ error: { code: "out_of_season", message: "This pond is closed until Spring." } }, { status: 409 });
    await userEvent.click(fishButton());
    expect(await screen.findByText("This pond is closed until Spring.")).toBeInTheDocument();
  });
});
