import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "../src/App";
import { CALM_MS, TUMBLE_MS } from "../src/components/FishingScreen";
import { FISHING, TROUT_POND } from "../src/menus";
import { ALL_ICONS, SCENES } from "../src/icons";
import { ITEMS } from "@shared/items";
import { readFileSync, statSync } from "node:fs";
import path from "node:path";

// Covers docs/specs/020-fishing.md, AC-1, AC-2, AC-5, AC-6, AC-8, AC-9, AC-11 and AC-12 (browser
// side). AC-3, AC-4, AC-7 and AC-10 are in backend/tests.

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));

afterEach(() => vi.useRealTimers());

type Server = {
  energy: number;
  items: { itemId: string; quantity: number }[];
  rolls: number[];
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
    casts: 0,
    ...start,
  };
  const stats = () => ({ energy: { current: s.energy, max: 100 }, health: { current: 10, max: 10 } });
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      if (url === "/api/v1/me") return Response.json({ signedIn: true });
      if (url === "/api/v1/me/character")
        return Response.json({ character: { userName: "SunnyPeach42", iconId: "fox", stats: stats(), date: { dayCount: 0, year: 1, month: "sprong", day: 1 } } });
      if (url === "/api/v1/me/farm") return Response.json({ farm: { name: "Bramble Farm", iconId: "cottage" } });
      if (url === "/api/v1/me/inventory") return Response.json({ items: s.items });
      if (url === "/api/v1/health") return Response.json({ ok: true, db: true });
      if (url === "/api/v1/me/fishing/casts" && init?.method === "POST") {
        s.casts++;
        if (s.castAnswer) return s.castAnswer();
        expect(JSON.parse(String(init.body))).toEqual({ spotId: "trout-pond" });
        const roll = s.rolls[(s.casts - 1) % s.rolls.length]!;
        s.energy -= 10;
        const caught = roll >= 51;
        if (caught) {
          const t = s.items.find((i) => i.itemId === "trout");
          if (t) t.quantity++;
          else s.items.push({ itemId: "trout", quantity: 1 });
        }
        return Response.json({ roll, catch: caught ? { itemId: "trout", quantity: 1 } : null, stats: stats() });
      }
      throw new Error(`unexpected ${url}`);
    }),
  );
  return s;
}

const bar = () => screen.getByRole("banner");
const fishButton = () => screen.getByRole("button", { name: /Fish|Casting/ });

async function atCrossroads() {
  render(<App />);
  await screen.findByRole("heading", { name: "Crossroads" });
}

async function atPond() {
  await atCrossroads();
  await userEvent.click(screen.getByRole("button", { name: /Go fishing/ }));
  await userEvent.click(await screen.findByRole("button", { name: /Trout pond/ }));
  await screen.findByRole("heading", { name: "Trout pond" });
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
    expect(rows.at(-1)).toHaveTextContent("Go fishing");
    expect(rows.at(-1)).toHaveTextContent("Ponds to cast a line in");
    expect(rows.at(-1)!.querySelector("img")?.getAttribute("src")).toBe("/icons/menu-fishing.png");
    await userEvent.click(rows.at(-1)!);
    expect(within(bar()).getByRole("heading", { name: "Go fishing" })).toBeInTheDocument();
    await userEvent.click(within(bar()).getByRole("button", { name: "About fishing" }));
    expect(screen.getByRole("dialog", { name: "Go fishing" })).toHaveTextContent(FISHING.info);
    expect(FISHING.info).toBe("Places to fish. Each cast costs 10 energy, and you need a fishing pole. More spots are coming soon.");
    await userEvent.click(screen.getByRole("button", { name: "Got it" }));
    const main = screen.getByRole("main");
    expect(within(main).getAllByRole("button")[0]).toBe(within(main).getByRole("button", { name: "Back to the Crossroads" }));
    const spots = within(screen.getByRole("list", { name: "Fishing spots" })).getAllByRole("button");
    expect(spots).toHaveLength(1);
    expect(spots[0]).toHaveTextContent("Trout pond");
    expect(spots[0]).toHaveTextContent("Calm water, full of trout");
    expect(spots[0]!.querySelector("img")?.getAttribute("src")).toBe("/icons/menu-trout-pond.png");
    expect(screen.getByText("More spots coming soon.")).toBeInTheDocument();
  });
});

describe("AC-2: the pond screen", () => {
  it("back row to Go fishing, the pond on top, the Fish button with 10 energy, the pop-up", async () => {
    fakeServer();
    await atPond();
    const main = screen.getByRole("main");
    const back = within(main).getByRole("button", { name: "Back to Go fishing" });
    expect(within(main).getAllByRole("button")[0]).toBe(back);
    const pond = screen.getByTestId("pond");
    expect(pond.className).toContain("h-[40vh]");
    expect(within(pond).getByRole("img", { name: "The Trout pond" })).toHaveAttribute("src", "/scenes/trout-pond-1.png");
    expect(screen.getByTestId("pond-ripple")).toHaveAttribute("src", "/scenes/trout-pond-2.png");
    expect(pond.compareDocumentPosition(fishButton())).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(fishButton()).toHaveTextContent("10 energy");
    expect(fishButton().className).toContain("min-h-11");
    await userEvent.click(within(bar()).getByRole("button", { name: "About the Trout pond" }));
    expect(screen.getByRole("dialog", { name: "Trout pond" })).toHaveTextContent(TROUT_POND.info);
    await userEvent.click(screen.getByRole("button", { name: "Got it" }));
    await userEvent.click(back);
    expect(await screen.findByRole("list", { name: "Fishing spots" })).toBeInTheDocument();
  });
});

describe("AC-8: a cast", () => {
  it("tumbles the dice about a second, then shows the roll and the catch; energy drops by 10", async () => {
    reduceMotion(false);
    fakeServer({ rolls: [74] });
    await atPond();
    const started = Date.now();
    await userEvent.click(fishButton());
    expect(screen.getByTestId("dice").querySelectorAll("img.dice-tumble")).toHaveLength(2);
    expect(fishButton()).toBeDisabled();
    expect(await screen.findByText("You caught a Trout!", {}, { timeout: 3000 })).toBeInTheDocument();
    expect(Date.now() - started).toBeGreaterThanOrEqual(TUMBLE_MS - 50);
    expect(screen.queryByTestId("dice")).not.toBeInTheDocument();
    expect(screen.getByTestId("roll")).toHaveTextContent("74");
    expect(screen.getByRole("status").querySelector("img")?.getAttribute("src")).toBe("/icons/item-trout.png");
    expect(screen.getByRole("meter", { name: "Energy" })).toHaveTextContent("90/100");
  });

  it("a miss says Nothing bit. Try again.", async () => {
    reduceMotion(true);
    fakeServer({ rolls: [50] });
    await atPond();
    await userEvent.click(fishButton());
    expect(await screen.findByText("Nothing bit. Try again.")).toBeInTheDocument();
    expect(screen.getByTestId("roll")).toHaveTextContent("50");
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
    await act(() => new Promise((r) => setTimeout(r, CALM_MS + 50)));
    expect(screen.queryByText("You caught a Trout!")).not.toBeInTheDocument();
    server.castAnswer = () => new Response("", { status: 500 });
    await userEvent.click(screen.getByRole("button", { name: /Trout pond/ }));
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
    await userEvent.click(await screen.findByRole("button", { name: /Trout pond/ }));
    expect(await screen.findByText("Too tired to fish. You need 10 energy.")).toBeInTheDocument();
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
    await userEvent.click(await screen.findByRole("button", { name: /Trout pond/ }));
    expect(await screen.findByText("You need a fishing pole.")).toBeInTheDocument();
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
    await userEvent.click(await screen.findByRole("button", { name: /Trout pond/ }));
    expect(await screen.findByText("Can't reach the farm")).toBeInTheDocument();
  });
});

describe("AC-9: the trout in the inventory", () => {
  it("shows after the Fishing pole", async () => {
    reduceMotion(true);
    fakeServer({ rolls: [88] });
    await atPond();
    await userEvent.click(fishButton());
    await screen.findByText("You caught a Trout!");
    await userEvent.click(within(bar()).getByRole("button", { name: "Open your page" }));
    await userEvent.click(await screen.findByRole("button", { name: /Inventory/ }));
    const tiles = await screen.findAllByRole("listitem");
    expect(tiles.map((t) => t.textContent)).toEqual([expect.stringContaining("Gold"), expect.stringContaining("Fishing pole"), expect.stringContaining("Trout")]);
    expect(ITEMS.map((i) => i.id)).toEqual(["gold", "fishing-pole", "trout"]);
  });
});

describe("AC-11: Reduce Motion", () => {
  it("no ripple and no tumble; the result comes after a short pause", async () => {
    const css = readFileSync(path.join(import.meta.dirname, "../src/index.css"), "utf8");
    const calm = css.slice(css.indexOf("@media (prefers-reduced-motion: reduce)"));
    expect(calm).toMatch(/\.pond-ripple\s*{\s*animation: none;/);
    expect(calm).toMatch(/\.dice-tumble\s*{\s*animation: none;/);
    expect(CALM_MS).toBeLessThan(TUMBLE_MS);
    reduceMotion(true);
    fakeServer();
    await atPond();
    const started = Date.now();
    await userEvent.click(fishButton());
    await screen.findByText("You caught a Trout!");
    expect(Date.now() - started).toBeLessThan(TUMBLE_MS);
  });
});

describe("AC-12: the pictures", () => {
  it("the four new icons are listed; the pond scene has two frames on disk", () => {
    expect(ALL_ICONS).toEqual(expect.arrayContaining(["menu-fishing", "menu-trout-pond", "item-trout", "game-d10"]));
    expect(SCENES).toEqual(["trout-pond-1", "trout-pond-2"]);
    for (const id of SCENES) {
      const file = path.join(import.meta.dirname, `../public/scenes/${id}.png`);
      expect(statSync(file).size).toBeLessThan(10_000);
      const png = readFileSync(file);
      expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([128, 120]);
    }
  });
});
