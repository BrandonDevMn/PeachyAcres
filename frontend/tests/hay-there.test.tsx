import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { balance } from "@shared/balance";
import { gapAt, mostBales, speedAt } from "@shared/hay-there";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../src/App";
import HayThereScreen, { BREATHER_MS, landingKey } from "../src/components/HayThereScreen";
import * as flying from "../src/hayThere";
import { GAME_PICTURES, PRELOAD_IMAGES, TOWN_BANNERS } from "../src/icons";
import { readPhone, writePhone } from "../src/phoneStore";
import { openPlace } from "./helpers/nav";

// Covers docs/design/hay-there.md (the app; the server's side is in backend hay-there.test.ts).

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));
// The screen's flights can be scripted; the rules below use the real step.
const script = vi.hoisted(() => ({ step: null as null | ((f: never) => unknown) }));
vi.mock("../src/hayThere", async (load) => {
  const real = await load<typeof import("../src/hayThere")>();
  return { ...real, step: (f: never, random: () => number) => (script.step ? script.step(f) : real.step(f, random)) };
});
const { ready, flap, step, HEN, WIDTH, HEIGHT, GROUND, BALE, STEP, tumble } = flying;

const seeded = (n: number) => () => (n = (n * 1103515245 + 12345) % 2147483648) / 2147483648;

/**
 * A pilot who tries both flapping and not at every moment and keeps every flight that's still up:
 * if there's a way through, it finds one. Returns a flight that got there, and how long it took.
 */
function wayThrough(seed: number, from: number, until: number) {
  const random = seeded(seed);
  const gaps: number[] = []; // every flight meets the same towers
  const gap = (n: number) => {
    while (gaps.length <= n) gaps.push(random());
    return gaps[n]!;
  };
  let up = [{ ...ready(), bales: from, sent: from }];
  let steps = 0;
  while (up.length && up[0]!.bales < until) {
    const next = up.flatMap((f) =>
      [f, flap(f)].map((g) => {
        for (let i = 0; i < 8 && !g.crashed; i++) {
          const n = g.sent;
          g = step(g, () => gap(n));
        }
        return g;
      }),
    );
    steps += 8;
    const seen = new Set<string>();
    up = next.filter((f) => {
      const like = `${Math.round(f.y / 6)}:${Math.round(f.falling / 40)}`;
      return !f.crashed && !seen.has(like) && !!seen.add(like);
    });
  }
  return { flight: up[0], seconds: steps * STEP };
}

describe("HAY-2, HAY-3: the flight", () => {
  it("she falls, a flap lifts her, the ground ends it, the sky only stops her", () => {
    let f = ready();
    const start = f.y;
    for (let i = 0; i < 10; i++) f = step(f, seeded(1));
    expect(f.y).toBeGreaterThan(start);
    const low = f.y;
    f = flap(f);
    for (let i = 0; i < 10; i++) f = step(f, seeded(1));
    expect(f.y).toBeLessThan(low);
    for (let i = 0; i < 200; i++) f = step(flap(f), seeded(1));
    expect([f.y, f.crashed]).toEqual([HEN.halfHeight, false]);
    f = ready();
    while (!f.crashed) f = step(f, seeded(1));
    expect(f.y + HEN.halfHeight).toBeGreaterThanOrEqual(HEIGHT - GROUND);
    expect(step(f, seeded(1))).toBe(f);
    expect(flap(f)).toBe(f);
    const bonked = { ...f, y: 100, falling: -300 };
    expect(tumble(bonked, 0.1).y).toBeGreaterThan(100);
    expect(tumble({ ...bonked, falling: 5000 }, 1).y).toBe(HEIGHT - GROUND - HEN.halfHeight);
  });

  it("hay above or below the gap ends it; a tower passed counts once", () => {
    const tower = { x: HEN.x - 10, top: 100, bottom: 260, passed: false };
    const at = (y: number, x = tower.x) => step({ ...ready(), y, towers: [{ ...tower, x }], sent: 1 }, seeded(1));
    expect(at(180).crashed).toBe(false);
    expect(at(105).crashed).toBe(true);
    expect(at(255).crashed).toBe(true);
    let f = at(180, HEN.x - HEN.halfWidth - BALE + 0.5);
    expect(f.bales).toBe(1);
    f = step(f, seeded(1));
    expect(f.bales).toBe(1);
  });

  it("gaps stay on the screen, the right size, and within reach of the last; towers are evenly apart", () => {
    let f = ready();
    const tops: number[] = [];
    for (let i = 0; tops.length < 400; i++) {
      const sent = f.sent;
      f = { ...step({ ...f, y: 200, falling: 0 }, seeded(i * 7919 + 3)), crashed: false };
      if (f.sent === sent) continue;
      const t = f.towers.at(-1)!;
      expect(t.top).toBeGreaterThanOrEqual(40);
      expect(t.bottom).toBeLessThanOrEqual(HEIGHT - GROUND - 40);
      expect(t.bottom - t.top).toBeCloseTo(gapAt(sent));
      if (tops.length) expect(Math.abs(t.top - tops.at(-1)!)).toBeLessThanOrEqual(100);
      const before = f.towers.at(-2);
      if (before) expect(t.x - before.x).toBeCloseTo(balance.hayThere.apart);
      else expect(t.x).toBeGreaterThanOrEqual(WIDTH);
      tops.push(t.top);
    }
    expect(Math.max(...tops) - Math.min(...tops)).toBeGreaterThan(150);
  });
});

describe("HAY-4, HAY-7: it gets harder, but stays fair", () => {
  it("there's always a way through, hardest part included, and the server's time check never stops it", () => {
    const hardest = balance.hayThere.harderEvery * balance.hayThere.hardestAfter;
    for (let seed = 1; seed <= 8; seed++) {
      for (const from of [0, hardest]) {
        const { flight, seconds } = wayThrough(seed, from, from + 30);
        expect(flight, `run ${seed} from bale ${from}`).toBeDefined();
        expect(30).toBeLessThanOrEqual(mostBales(seconds * 1000));
      }
    }
  }, 60_000);

  it("the towers do come faster", () => {
    const time = (from: number) => wayThrough(5, from, from + 5).seconds;
    expect(speedAt(100)).toBeGreaterThan(speedAt(0));
    expect(time(100)).toBeLessThan(time(0));
  });
});

const STATS = { energy: { current: 90, max: 100 }, health: { current: 10, max: 10 } };
const props = (energy = 90) => ({ farmer: "Wren", stats: { ...STATS, energy: { current: energy, max: 100 } }, onItems: vi.fn(), onStats: vi.fn(), onToast: vi.fn(), onOffline: vi.fn() });
const START = "POST /api/v1/me/casino/hay-there";
const LAND = "POST /api/v1/me/casino/hay-there/landings";
const says = () => screen.getByTestId("hay-says");
const fly = () => screen.getByRole("button", { name: /^Fly/ });

function server(answers: Record<string, () => Response>) {
  const calls: string[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const key = `${init?.method ?? "GET"} ${url}`;
      calls.push(init?.body ? `${key} ${String(init.body)}` : key);
      const answer = answers[key];
      if (!answer) throw new Error(`unexpected ${key}`);
      return answer();
    }),
  );
  return calls;
}
const started = () => Response.json({ runId: "r1", stats: STATS }, { status: 201 });
const paid = (goldWon: number) => () => Response.json({ goldWon, items: [{ itemId: "gold", quantity: goldWon }] });

/** Each step passes a bale; she crashes after this many (never, with Infinity). */
const crashAfter = (n: number) => {
  script.step = (f: never) => {
    const now = f as flying.Flight;
    return now.bales >= n ? { ...now, crashed: true } : { ...now, bales: now.bales + 1 };
  };
};

describe("HAY-1, HAY-5, HAY-6: the screen", () => {
  let frames: FrameRequestCallback[] = [];
  let clock = 0;
  /** Lets this many steps of flight go by. */
  const frame = (steps = 1) =>
    act(() => {
      for (let i = 0; i < steps; i++) {
        clock += STEP * 1000 + 0.001;
        for (const f of frames.splice(0)) f(clock);
      }
    });
  beforeEach(() => {
    window.localStorage.clear();
    frames = [];
    vi.stubGlobal("requestAnimationFrame", (f: FrameRequestCallback) => frames.push(f));
    vi.stubGlobal("cancelAnimationFrame", () => (frames = []));
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  });
  afterEach(() => {
    script.step = null;
  });
  const takeOff = async () => {
    await userEvent.click(fly());
    await screen.findByText("Tap to flap");
    frame();
    fireEvent.pointerDown(screen.getByRole("button", { name: "Flap" }));
  };

  it("a run that wins: two calls, the Peachies, plain words", async () => {
    const calls = server({ [START]: started, [LAND]: paid(2) });
    const p = props();
    render(<HayThereScreen {...p} />);
    expect(says()).toHaveTextContent("Every 10 you pass wins 1 Peachy.");
    fireEvent.pointerDown(screen.getByRole("button", { name: "Flap" })); // nothing to fly yet
    crashAfter(24);
    await takeOff();
    expect(p.onStats).toHaveBeenCalledWith(STATS);
    frame(5);
    expect(screen.getByTestId("bales")).toHaveTextContent("5");
    expect(readPhone(landingKey("Wren"))).toBeNull();
    frame(10);
    expect(readPhone(landingKey("Wren"))).toEqual({ id: "r1", bales: 10 }); // kept even if the app is closed now
    frame(20);
    await waitFor(() => expect(says()).toHaveTextContent("You passed 24 bales and won 2 Peachies."));
    expect(calls).toEqual([START, `${LAND} {"runId":"r1","bales":24}`]);
    expect(p.onItems).toHaveBeenCalledWith([{ itemId: "gold", quantity: 2 }]);
    expect(p.onToast).toHaveBeenCalledWith({ icon: "/icons/item-gold.png", text: "+2 Peachies" });
    expect(readPhone(landingKey("Wren"))).toBeNull();
    await waitFor(() => expect(screen.getByRole("button", { name: /^Fly again/ })).toBeEnabled());
  });

  it("a short run makes one call; Fly again waits a moment", async () => {
    const calls = server({ [START]: started });
    render(<HayThereScreen {...props()} />);
    crashAfter(1);
    await userEvent.click(fly());
    await screen.findByText("Tap to flap");
    frame();
    fireEvent.keyDown(screen.getByRole("button", { name: "Flap" }), { key: "a" });
    expect(screen.getByText("Tap to flap")).toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole("button", { name: "Flap" }), { key: " " });
    frame(4);
    expect(screen.queryByTestId("hay-says")).not.toBeInTheDocument(); // she tumbles first
    fireEvent.pointerDown(screen.getByRole("button", { name: "Flap" }));
    frame(4);
    await waitFor(() => expect(says()).toHaveTextContent("You passed 1 bale. Every 10 wins 1 Peachy."));
    expect(fly()).toBeDisabled();
    await waitFor(() => expect(fly()).toBeEnabled(), { timeout: BREATHER_MS + 1000 });
    expect(calls).toEqual([START]);
  });

  it("leaving the page, or the app, ends the run and keeps what it won", async () => {
    const calls = server({ [START]: started, [LAND]: paid(1) });
    const p = props();
    const r = render(<HayThereScreen {...p} />);
    crashAfter(Infinity);
    await takeOff();
    frame(13);
    r.unmount();
    await waitFor(() => expect(p.onItems).toHaveBeenCalledTimes(1));
    expect(calls.at(-1)).toMatch(/"bales":1[0-3]}$/);

    render(<HayThereScreen {...p} />);
    await takeOff();
    frame(13);
    vi.spyOn(document, "hidden", "get").mockReturnValue(true);
    act(() => void document.dispatchEvent(new Event("visibilitychange")));
    await waitFor(() => expect(says()).toHaveTextContent("won 1 Peachy."));
    expect(p.onItems).toHaveBeenCalledTimes(2);
  });

  it("a claim that didn't get through is made again; a refused one is dropped", async () => {
    writePhone(landingKey("Wren"), { id: "old", bales: 31 });
    server({ [LAND]: () => new Response("", { status: 500 }) });
    const p = props();
    const r = render(<HayThereScreen {...p} />);
    expect(fly()).toBeDisabled();
    await waitFor(() => expect(p.onOffline).toHaveBeenCalled());
    expect(readPhone(landingKey("Wren"))).toEqual({ id: "old", bales: 31 });
    r.unmount();
    server({ [LAND]: () => Response.json({ error: { code: "game_over", message: "x" } }, { status: 409 }) });
    render(<HayThereScreen {...p} />);
    await waitFor(() => expect(says()).toHaveTextContent("You passed 31 bales, but this run was already over."));
    expect(readPhone(landingKey("Wren"))).toBeNull();
    expect(p.onToast).not.toHaveBeenCalled();
  });

  it("too tired says what to do; a refusal says it too; a failure goes offline", async () => {
    const r = render(<HayThereScreen {...props(0)} />);
    expect(fly()).toBeDisabled();
    expect(screen.getByText("You need 1 energy to fly. Sleep at your farm to fill it up.")).toBeInTheDocument();
    r.unmount();
    server({ [START]: () => Response.json({ error: { code: "too_tired", message: "x" } }, { status: 409 }) });
    const r2 = render(<HayThereScreen {...props()} />);
    await userEvent.click(fly());
    await waitFor(() => expect(says()).toHaveTextContent("You need 1 energy to fly."));
    r2.unmount();
    server({ [START]: () => new Response("", { status: 500 }) });
    const p = props();
    render(<HayThereScreen {...p} />);
    await userEvent.click(fly());
    await waitFor(() => expect(p.onOffline).toHaveBeenCalled());
  });
});

describe("HAY-8: the page", () => {
  it("opens from Lola's page, with her banner and Back; its pictures load up front", async () => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    server({
      "GET /api/v1/me": () => Response.json({ signedIn: true }),
      "GET /api/v1/me/character": () => Response.json({ character: { userName: "Wren", iconId: "fox", stats: STATS } }),
      "GET /api/v1/me/farm": () => Response.json({ farm: { name: "Wren Farm", iconId: "cottage" } }),
      "GET /api/v1/health": () => Response.json({ ok: true, db: true }),
    });
    render(<App />);
    await screen.findByRole("heading", { name: "Welcome" });
    await openPlace("The Lucky Peach, Casino");
    await userEvent.click(screen.getByRole("button", { name: /Hay There/ }));
    expect(within(screen.getByRole("banner")).getByRole("heading", { name: "Hay There" })).toBeInTheDocument();
    expect(screen.getByTestId("location-banner").querySelector("img")?.getAttribute("src")).toBe(TOWN_BANNERS.lola);
    await userEvent.click(within(screen.getByRole("banner")).getByRole("button", { name: "Back to The Lucky Peach" }));
    expect(screen.getByRole("list", { name: "Games" })).toBeInTheDocument();
    expect(PRELOAD_IMAGES).toEqual(expect.arrayContaining([...Object.values(GAME_PICTURES), "/icons/anim-hen-1.png", "/icons/game-hay-bale.png"]));
  });
});
