import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { balance } from "@shared/balance";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import DashScreen from "../src/components/dash/DashScreen";
import type { RacePlay } from "../src/rooms/race";
import { Room } from "../src/rooms/room";
import { setOn } from "../src/switches";
import { DASH } from "../src/dash/game";
import { LEVEL, START, seenAt } from "../src/dash/level";
import { Painter, type Scene, poseOf } from "../src/dash/paint";
import { type Runner, runnerAt } from "../src/dash/run";
import { Network, Server, depsFor, person, seconds } from "./helpers/pretendPhones";

// Covers docs/design/peachy-dash.md: the screen, and what is drawn where.

const GO = balance.dash.countSeconds;
let room: Room;
let hidden = () => {};
const done = vi.fn();
const scenes: Scene[] = [];
const pass = (s: number) => act(async () => void (await seconds(s)));
const key = (what: "keyDown" | "keyUp", k: string) => fireEvent[what](window, { key: k });
const said = () => screen.getByRole("status").textContent;
const me = () => scenes.at(-1)!.me;

describe("the screen", () => {
  function show() {
    const Shown = () => <DashScreen room={room} view={room.get()} onDone={done} />;
    const { rerender } = render(<Shown />);
    hidden();
    hidden = room.subscribe(() => act(() => rerender(<Shown />)));
  }
  function begin(villagers: ("lola" | "daisy")[] = ["lola"]) {
    room = Room.create({ ...depsFor("Hana", new Server(), new Network()), games: { "peachy-dash": DASH } }, person("Hana"));
    for (const v of villagers) room.addVillager(v);
    room.pickGame("peachy-dash");
    room.pick("plum");
    room.start();
    show();
  }
  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
    done.mockClear();
    scenes.length = 0;
    vi.spyOn(Painter, "on").mockReturnValue({ draw: (s: Scene) => (scenes.push({ ...s, me: { ...s.me } }), new Map(s.ghosts.slice(0, 1).map((g) => [g.seat, { x: 0.4, y: 0.3 }]))) } as unknown as Painter);
  });
  afterEach(() => {
    hidden();
    room.pause();
    setOn("calm", false);
    vi.useRealTimers();
  });

  it("DASH-20: counts down, then has the place, the time, the bar and everyone's names", async () => {
    begin(["lola", "daisy"]);
    await pass(0.2);
    expect(said()).toBe("3");
    await pass(GO);
    expect(said()).toBe("Go!");
    await pass(2);
    expect(screen.getByLabelText("Place")).toHaveTextContent("3rd");
    expect(screen.getByLabelText("Time").textContent).toMatch(/^0:02\.\d$/);
    const heads = [...screen.getByRole("img", { name: "How far everyone is" }).children] as HTMLElement[];
    expect(heads).toHaveLength(3);
    expect(heads.at(-1)!.style.left).toBe("0%"); // you, on top, still at the start
    expect(parseFloat(heads[0]!.style.left)).toBeGreaterThan(1);
    expect([...document.querySelectorAll("span")].filter((s) => /^(Lola|Daisy)$/.test(s.textContent!)).map((s) => s.style.opacity).sort()).toEqual(["0", "0.85"]);
    expect(scenes.at(-1)).toMatchObject({ fruit: "plum", still: false });
    expect(scenes.at(-1)!.ghosts).toHaveLength(2);
  });
  it("DASH-8 to DASH-10: the Peachy Boy's buttons run, jump and pound, and DASH-23: Reduce motion is told", async () => {
    begin();
    await pass(GO + 0.1);
    key("keyDown", "ArrowRight");
    await pass(0.5);
    expect(me().x).toBeGreaterThan(START + 15);
    key("keyDown", "x");
    await pass(0.25);
    expect(me().y).toBeGreaterThan(30);
    key("keyDown", "z");
    await pass(0.05);
    expect(me().pound).not.toBe(0);
    setOn("calm", true);
    await pass(0.1);
    expect(scenes.at(-1)!.still).toBe(true);
    key("keyDown", "Enter");
    expect(screen.getByRole("region", { name: "Peachy Dash" })).toHaveTextContent("The race goes on.");
    fireEvent.click(screen.getByRole("button", { name: "Leave" }));
    expect(screen.getByRole("region", { name: "Leave the game?" })).toBeInTheDocument();
  });
  it("DASH-15: a phone opened again is at its checkpoint, and DASH-22: a finish is told, and the results shown", async () => {
    begin(["lola"]);
    await pass(GO + 0.1);
    room.here({ [room.get().me]: [LEVEL.goal - 40, LEVEL.checkpoints[2]!.y, 150, 0, 0, 0, 3, 50] });
    hidden();
    cleanup();
    show();
    await pass(0.1);
    expect(me()).toMatchObject({ flags: 3 });
    expect(me().x).toBeCloseTo(LEVEL.checkpoints[2]!.x, 0);
    expect(said()).not.toBe("Checkpoint!");
    act(() => room.report({ ms: 50_000 }));
    const last = room.get().state.last as RacePlay;
    expect(last.times["villager-lola"]).toBeGreaterThan(50_000);
    expect(screen.getByRole("region", { name: "You won!" })).toHaveTextContent("Lola");
    fireEvent.click(screen.getByRole("button", { name: "Back to the room" }));
    key("keyDown", "Escape");
    expect(done).toHaveBeenCalledTimes(2);
  });
  it("DASH-15: passing a flag says so", async () => {
    begin();
    await pass(GO + 1);
    // Set down just before the first flag.
    const race = scenes.length;
    expect(race).toBeGreaterThan(0);
    const { Race } = await import("../src/dash/race");
    const advance = vi.spyOn(Race.prototype, "advance").mockImplementationOnce(function (this: InstanceType<typeof Race>) {
      this.me.flags = 1;
    });
    await pass(0.3);
    advance.mockRestore();
    expect(said()).toBe("Checkpoint!");
    await pass(1.5);
    expect(said()).toBe("");
  });
});

describe("the drawing", () => {
  const drawn: { on: HTMLCanvasElement; src: string; args: number[]; alpha: number }[] = [];
  let loaded = true;
  /** Where the dirt's pattern was laid from, each time some was drawn. */
  const laid: number[] = [];
  beforeEach(() => {
    drawn.length = 0;
    laid.length = 0;
    let down = 0;
    const stones = {};
    loaded = true;
    vi.spyOn(HTMLImageElement.prototype, "complete", "get").mockImplementation(() => loaded);
    vi.spyOn(HTMLImageElement.prototype, "naturalWidth", "get").mockReturnValue(384);
    vi.spyOn(HTMLImageElement.prototype, "naturalHeight", "get").mockReturnValue(26);
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(function (this: HTMLCanvasElement) {
      const own: Record<string, unknown> = {
        globalAlpha: 1,
        createPattern: () => stones,
        save: () => (down = 0),
        translate: (_x: number, y: number) => (down += y),
        fillRect: () => own.fillStyle === stones && laid.push(down),
        drawImage: (img: HTMLImageElement, ...args: number[]) => void drawn.push({ on: this, src: img.src.split("/").pop()!.replace(".webp", ""), args, alpha: own.globalAlpha as number }),
      };
      return new Proxy(own, { get: (o, k: string) => o[k] ?? (() => {}), set: (o, k: string, v) => ((o[k] = v), true) }) as never;
    });
  });
  function canvas(width = 440, height = 480) {
    const c = document.createElement("canvas");
    Object.defineProperties(c, { clientWidth: { value: width }, clientHeight: { value: height } });
    return c;
  }
  const scene = (r: Runner, more: Partial<Scene> = {}): Scene => ({ me: r, seat: "me", fruit: "peach", ghosts: [], clock: 10, still: false, ...more });
  const names = () => drawn.map((d) => d.src);

  it("DASH-20: whole dots, you a third from the left, and jumping doesn't move the ground", () => {
    vi.stubGlobal("devicePixelRatio", 3);
    const c = canvas();
    const p = Painter.on(c)!;
    const r = { ...runnerAt(), x: 500 };
    p.draw(scene(r));
    expect([c.width, c.height]).toEqual([660, 720]);
    const mine = () => drawn.filter((d) => d.src === "run-peach").at(-1)!.args;
    expect(mine()[4]! + 48).toBeCloseTo(660 * 0.36, -1);
    const grass = () => drawn.find((d) => d.src === "grass")!.args[5];
    const before = grass();
    const y = mine()[5]!;
    drawn.length = 0;
    p.draw(scene({ ...r, y: 40, onGround: false }));
    expect(grass()).toBe(before);
    expect(mine()[5]).toBe(y - 80);
  });
  it("DASH-20: the dirt goes up and down with the grass on it", () => {
    const p = Painter.on(canvas())!;
    const r = { ...runnerAt(), x: 500 };
    const apart = (more: Partial<Runner>) => {
      drawn.length = laid.length = 0;
      p.draw(scene({ ...r, ...more }));
      return { grass: drawn.find((d) => d.src === "grass")!.args[5]!, dirt: laid[0]! };
    };
    const low = apart({});
    let high = low;
    for (let i = 0; i < 20; i++) high = apart({ y: 24 }); // up a step
    expect(high.grass).toBeGreaterThan(low.grass + 20);
    expect(high.dirt - low.dirt).toBe(high.grass - low.grass);
  });
  it("DASH-2: ghosts are see-through and drawn before you, and have a spot for their name; those far off haven't", () => {
    const ghost = (seat: string, x: number, look: 0 | 1 | 2 | 3 = 0) => ({ seat, fruit: "lemon" as const, x, y: 0, vx: 100, left: false, look });
    const spots = Painter.on(canvas())!.draw(scene({ ...runnerAt(), x: 300 }, { ghosts: [ghost("ana", 320), ghost("ben", 340, 3), ghost("far", 5000)] }));
    expect([...spots.keys()]).toEqual(["ana", "ben"]);
    const runners = drawn.filter((d) => d.src.startsWith("run-"));
    expect(runners.map((d) => [d.src, d.alpha])).toEqual([["run-lemon", 0.45], ["run-lemon", 0.45], ["run-peach", 1]]);
  });
  it("DASH-14: you blink while nothing can hurt you", () => {
    const p = Painter.on(canvas())!;
    const there = (clock: number) => ((drawn.length = 0), p.draw(scene({ ...runnerAt(), safe: 0.5 }, { clock })), names().includes("run-peach"));
    expect([there(1.05), there(1.15)].sort()).toEqual([false, true]);
  });
  it("DASH-21: the legs go with the ground", () => {
    const at = (x: number, vx = 100, look: 0 | 1 | 2 | 3 = 0) => poseOf({ x, vx, look });
    expect([at(0, 0), at(1), at(14), at(27), at(40), at(53), at(-1)]).toEqual([0, 1, 2, 3, 2, 1, 2]);
    expect([at(0, 100, 1), at(0, 0, 2)]).toEqual([4, 5]);
  });
  it("DASH-3, DASH-23: your squashed and broken things go, in pieces, but not with Reduce motion", () => {
    const crate = LEVEL.crates[0]!;
    const near = { ...runnerAt(), x: crate.x, y: crate.y, onGround: true };
    const count = (what: string) => names().filter((n) => n === what).length;
    const p = Painter.on(canvas())!;
    p.draw(scene(near));
    const all = count("crate");
    drawn.length = 0;
    p.draw(scene({ ...near, broken: [0] }, { clock: 10.1 }));
    expect(count("crate")).toBe(all - 1 + 4);
    drawn.length = 0;
    p.draw(scene({ ...near, broken: [0] }, { clock: 10.2, still: true }));
    expect(count("crate")).toBe(all - 1);
    drawn.length = 0;
    p.draw(scene({ ...near, broken: [0] }, { clock: 12 }));
    expect(count("crate")).toBe(all - 1);
    drawn.length = 0;
    p.draw(scene(near, { clock: 12.1 })); // back at a checkpoint
    expect(count("crate")).toBe(all);
    // A beetle lies flat for a moment; a crow falls.
    for (const kind of ["beetle", "crow"] as const) {
      const i = LEVEL.dangers.findIndex((d) => d.kind === kind);
      const s = seenAt(LEVEL.dangers[i]!, 20)[0]!;
      const by = { ...runnerAt(), x: s.x, squashed: [i] };
      const q = Painter.on(canvas())!;
      drawn.length = 0;
      q.draw(scene(by, { clock: 20 }));
      q.draw(scene(by, { clock: 20.3 }));
      expect(count(kind)).toBeGreaterThanOrEqual(2);
      const before = count(kind);
      q.draw(scene(by, { clock: 25 }));
      expect(count(kind) - before).toBeLessThan(2);
    }
  });
  it("the whole level can be drawn, with everything in it", () => {
    const p = Painter.on(canvas())!;
    for (let x = START; x < LEVEL.end; x += 150) for (const clock of [0, 1.3, 2.9]) p.draw(scene({ ...runnerAt(), x, flags: 1 }, { clock }));
    for (const what of ["far", "near", "dirt", "grass", "platform", "crate", "thorns", "beetle", "crow", "hay", "flag-up", "flag-down", "finish"].filter((w) => w !== "dirt")) expect(names()).toContain(what);
  });
  it("draws what it can before the pictures are there, and nothing with no room or no canvas", () => {
    loaded = false;
    expect(Painter.on(canvas())!.draw(scene(runnerAt())).size).toBe(0);
    expect(drawn).toEqual([]);
    expect(Painter.on(canvas(0, 0))!.draw(scene(runnerAt())).size).toBe(0);
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    expect(Painter.on(canvas())).toBeNull();
  });
});
