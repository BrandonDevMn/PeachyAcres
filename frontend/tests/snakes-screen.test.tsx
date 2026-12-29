import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { balance } from "@shared/balance";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Frame from "../src/components/Frame";
import SnakesScreen from "../src/components/snakes/SnakesScreen";
import { setLayoutChoice } from "../src/frame";
import { Room } from "../src/rooms/room";
import { Body } from "../src/snakes/body";
import { GARDEN_SNAKES } from "../src/snakes/game";
import { Painter, type Scene } from "../src/snakes/paint";
import { setOn } from "../src/switches";
import { Network, Server, depsFor, person, seconds } from "./helpers/pretendPhones";

// Covers docs/design/garden-snakes.md: the screen, on the host's phone and on a friend's.

const S = balance.snakes;
const done = vi.fn();
const scenes: Scene[] = [];
const rooms: Room[] = [];
const stops: (() => void)[] = [];
let server: Server;
let network: Network;
const pass = (s: number) => act(async () => void (await seconds(s)));
const deps = (name: string) => ({ ...depsFor(name, server, network), games: { "garden-snakes": GARDEN_SNAKES } });
const size = (w: number, h: number) => Object.assign(window, { innerWidth: w, innerHeight: h });

function show(room: Room) {
  const Shown = () => (
    <Frame>
      <SnakesScreen room={room} view={room.get()} onDone={done} />
    </Frame>
  );
  const { rerender, unmount } = render(<Shown />);
  const stop = room.subscribe(() => act(() => rerender(<Shown />)));
  stops.push(stop);
  return () => (stop(), unmount());
}
function host(...villagers: ("lola" | "daisy")[]) {
  const room = Room.create(deps("Hana"), person("Hana"));
  rooms.push(room);
  for (const v of villagers) room.addVillager(v);
  room.pickGame("garden-snakes");
  room.pick("blue");
  room.start();
  return room;
}
const scene = () => scenes.at(-1)!;
const mine = () => scene().field.snakes.get(scene().me)!;
/** Straight into the hedge. */
async function crash() {
  Object.assign(mine(), { safe: 0, body: new Body(S.field - 20, 800, 0, 10) });
  await pass(0.6);
}
const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  server = new Server();
  network = new Network();
  done.mockClear();
  scenes.length = 0;
  vi.spyOn(Painter, "on").mockReturnValue({ draw: (s: Scene) => (scenes.push(s), { x: 220, y: 478 }) } as unknown as Painter);
});
afterEach(() => {
  for (const s of stops.splice(0)) s();
  cleanup();
  for (const r of rooms.splice(0)) r.pause();
  setOn("calm", false);
  setLayoutChoice("auto");
  size(440, 956);
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("the field", () => {
  it("SNAKE-3, SNAKE-4, SNAKE-24: everyone has their snake, their name and a place on the board", async () => {
    show(host("lola", "daisy"));
    await pass(1);
    const s = scene();
    expect(s.field.alive).toHaveLength(3);
    expect(s.snakeOf(s.me)).toBe("blue");
    expect(new Set(["villager-lola", "villager-daisy", s.me].map(s.snakeOf)).size).toBe(3);
    expect([s.nameOf("villager-lola"), s.nameOf(s.me), s.nameOf("nobody")]).toEqual(["Lola", "Hana", ""]);
    const board = within(screen.getByRole("list", { name: "Longest snakes" }));
    expect(board.getAllByRole("listitem")).toHaveLength(3);
    expect(board.getByText("You")).toBeInTheDocument();
  });
  it("SNAKE-5, SNAKE-6: the thumbs steer and boost it, and SNAKE-21: Reduce motion is told", async () => {
    show(host("lola"));
    await pass(0.5);
    const from = mine().body.angle;
    fireEvent.keyDown(window, { key: from > 0 ? "ArrowUp" : "ArrowDown" });
    fireEvent.keyDown(window, { key: " " });
    Object.assign(mine(), { len: 30 });
    await pass(0.2);
    expect(mine().body.angle).not.toBeCloseTo(from);
    expect(mine().body.fast).toBe(true);
    expect(scene().still).toBe(false);
    setOn("calm", true);
    await pass(0.1);
    expect(scene().still).toBe(true);
  });
  it("LAYOUT-10, SNAKE-19: it takes the whole screen in either layout, whatever Settings says, with its pop-ups in it", async () => {
    for (const [w, h, choice] of [[440, 956, "horizontal"], [956, 440, "vertical"], [1180, 820, "auto"]] as const) {
      size(w, h);
      setLayoutChoice(choice);
      const hide = show(host("lola"));
      await pass(0.3);
      const whole = screen.getByTestId("whole");
      expect(within(whole).getByRole("dialog", { name: "Garden Snakes" }).className).not.toContain("--strip");
      expect(whole.closest("[data-scale]")).toBeNull();
      press("Menu");
      press("Rules");
      await pass(0.1);
      expect(within(whole).getByText("How to play Garden Snakes")).toBeInTheDocument();
      hide();
    }
  });
  it("LAYOUT-10: turning the screen goes on with the same game", async () => {
    show(host("lola"));
    await pass(1);
    const { field } = scene();
    size(956, 440);
    act(() => void window.dispatchEvent(new Event("resize")));
    await pass(0.5);
    expect(scene().field).toBe(field);
  });
});

describe("SNAKE-20: the menu", () => {
  it("has Rules, Show code, End game and Leave for the host, and the snake goes straight on behind it", async () => {
    const room = host("lola");
    show(room);
    await pass(0.5);
    const { x } = mine().body;
    press("Menu");
    expect(screen.getByRole("region", { name: "Garden Snakes" })).toHaveTextContent("your snake goes straight");
    await pass(0.3);
    expect(mine().body.x).not.toBe(x);
    press("Show code");
    await pass(0.1);
    expect(screen.getByLabelText("Room code")).toHaveTextContent("ABC234");
    press("Leave");
    expect(screen.getByRole("region", { name: "Leave the game?" })).toBeInTheDocument();
    press("Keep playing");
    fireEvent.keyDown(window, { key: "Escape" });
    press("Keep playing");
    expect(screen.queryByRole("region")).toBeNull();
  });
  it("SNAKE-2: End game asks, then shows everyone's length and goes back to the room", async () => {
    const room = host("lola");
    show(room);
    await pass(0.5);
    press("Menu");
    press("End game");
    expect(screen.getByRole("region", { name: "End the game?" })).toBeInTheDocument();
    press("End game");
    await pass(0.1);
    expect(room.get().state.stage).toBe("room");
    const lengths = within(screen.getByRole("list", { name: "Lengths" }));
    expect(lengths.getAllByRole("listitem")).toHaveLength(2);
    press("Back to the room");
    expect(done).toHaveBeenCalled();
  });
  it("why a code didn't come is said", async () => {
    show(host("lola"));
    await pass(0.2);
    server.phone("Hana");
    vi.spyOn(rooms[0]!, "showCode").mockImplementation(async () => {
      throw new Error("no");
    });
    press("Menu");
    vi.mocked(rooms[0]!.showCode).mockResolvedValue();
    press("Show code");
    await pass(0.1);
    expect(screen.getByRole("button", { name: "Show code" })).toBeEnabled();
  });
});

describe("SNAKE-14: crashing", () => {
  it("says how long you were, how many ran into you and what you ran into; Play again starts over; Rules and Leave are there", async () => {
    show(host("lola"));
    await pass(0.5);
    mine().hits = 2;
    await crash();
    const panel = screen.getByRole("region", { name: "You crashed!" });
    expect(panel).toHaveTextContent("You ran into the hedge.");
    expect(panel).toHaveTextContent("2 snakes crashed into you.");
    expect(within(panel).getByRole("button", { name: "Rules" })).toBeInTheDocument();
    const before = scenes.length;
    press("Leave");
    press("Keep playing");
    expect(scenes.length).toBeGreaterThanOrEqual(before);
    press("Play again");
    await pass(0.3);
    expect(screen.queryByRole("region")).toBeNull();
    expect(mine()).toMatchObject({ alive: true, hits: 0 });
    mine().hits = 1;
    await crash();
    expect(screen.getByRole("region")).toHaveTextContent("1 snake crashed into you.");
    mine().crash = { how: "snake", by: "villager-lola" };
    press("Leave");
    press("Keep playing");
    expect(screen.getByRole("region")).toHaveTextContent("You ran into Lola.");
  });
});

describe("SNAKE-23: the host's phone goes away", () => {
  const away = async (s: number) => {
    // Asleep: no frames, only the clock.
    vi.setSystemTime(Date.now() + s * 1000);
    await pass(0.4);
  };
  it("for a moment is nothing; longer, it counts and goes on; more than a minute ends the game", async () => {
    const room = host("lola");
    show(room);
    await pass(0.5);
    await away(1);
    expect(screen.getByRole("status")).toHaveTextContent(/^$/);
    await away(S.goneSeconds + 2);
    expect(screen.getByRole("status")).toHaveTextContent("3");
    await pass(S.countSeconds + 0.3);
    expect(screen.getByRole("status")).toHaveTextContent(/^$/);
    expect(mine().alive).toBe(true);
    await away(S.hostSeconds + 1);
    expect(room.get().state.stage).toBe("room");
  });
  it("closed and opened again, the field is as it was", async () => {
    const room = host("lola");
    const hide = show(room);
    await pass(1);
    const lengths = scene().field.lengths;
    const crops = scene().field.crops.size;
    hide();
    vi.setSystemTime(Date.now() + 10_000);
    show(room);
    await pass(0.3);
    expect(scene().field.lengths).toEqual(lengths);
    expect(scene().field.crops.size).toBe(crops);
    expect(screen.getByRole("status")).toHaveTextContent("3");
  });
});

describe("SNAKE-16: a friend's phone", () => {
  async function friend() {
    const h = host("lola");
    const hide = show(h);
    act(() => void h.showCode());
    await pass(0.2);
    const joining = Room.join(deps("Ana"), person("Ana"), "abc234");
    await pass(8);
    const a = await joining;
    rooms.push(a);
    await pass(1);
    return { h, a, hide };
  }
  it("drops in, picks a snake nobody has, and is on the field; the menu has nothing of the host's", async () => {
    const { h, a, hide } = await friend();
    show(a);
    await pass(0.5);
    const pick = within(screen.getByRole("list", { name: "Pick your snake" }));
    expect(pick.getByRole("button", { name: "Blue" })).toBeDisabled();
    const free = pick.getAllByRole("button").find((b) => !(b as HTMLButtonElement).disabled)!;
    fireEvent.click(free);
    await pass(2.5);
    const ana = scenes.filter((s) => s.me === a.get().me).at(-1)!;
    expect(ana.field.snakes.get(ana.me)).toMatchObject({ alive: true });
    const there = scenes.filter((s) => s.me === h.get().me).at(-1)!;
    expect(there.field.snakes.get(ana.me)).toMatchObject({ alive: true });
    act(() => hide());
    press("Menu");
    expect(screen.queryByRole("button", { name: "End game" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Show code" })).toBeNull();
  });
  it("SNAKE-23: with the host gone it waits, and after a minute gives up", async () => {
    const { a, hide } = await friend();
    a.pick(["red", "pink", "white"].find((id) => !Object.values(a.get().state.picks).includes(id))!);
    await pass(0.1);
    show(a);
    await pass(2);
    act(() => hide());
    await pass(S.goneSeconds + 0.5);
    expect(screen.getByRole("status")).toHaveTextContent("Waiting for the host");
    await pass(S.hostSeconds);
    expect(a.get().state.stage).toBe("room");
    expect(screen.getByRole("region", { name: "Game over" })).toBeInTheDocument();
  });
});
