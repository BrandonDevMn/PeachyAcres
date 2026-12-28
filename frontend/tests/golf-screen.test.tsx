import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import GolfScreen from "../src/components/golf/GolfScreen";
import { SEASONS } from "../src/golf/courses";
import { GOLF, type GolfPlay, courseOf } from "../src/golf/game";
import { Room } from "../src/rooms/room";
import { setOn } from "../src/switches";
import { Network, Server, depsFor, person } from "./helpers/pretendPhones";

// Covers docs/design/golf.md: the screen.

let room: Room;
const done = vi.fn();
function Shown() {
  return <GolfScreen room={room} view={room.get()} onDone={done} />;
}
let redraw = () => {};
const pass = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  done.mockClear();
  room = Room.create({ ...depsFor("Hana", new Server(), new Network()), random: Math.random, games: { golf: { ...GOLF, start: (s, p) => GOLF.start(s, p, () => 0) } } }, person("Hana"));
  room.addVillager("lola");
  room.pickGame("golf");
  room.pick("watermelon");
  room.start();
  const { rerender } = render(<Shown />);
  redraw = () => rerender(<Shown />);
  room.subscribe(() => act(() => redraw()));
});
afterEach(() => {
  room.pause();
  setOn("calm", false);
  vi.useRealTimers();
});
const field = () => screen.getByTestId("golf");
const drag = (dx: number, dy: number, up = true) => {
  fireEvent.pointerDown(field(), { clientX: 200, clientY: 500, pointerId: 1 });
  fireEvent.pointerMove(field(), { clientX: 200 + dx, clientY: 500 + dy, pointerId: 1 });
  if (up) fireEvent.pointerUp(field(), { clientX: 200 + dx, clientY: 500 + dy, pointerId: 1 });
};
const play = () => room.get().state.play as GolfPlay;
const me = () => room.get().me;

describe("GOLF-17: the screen", () => {
  it("has the hole, the clock, everyone with their shots, whose turn it is and the shots left", async () => {
    await pass(500);
    expect(field()).toHaveTextContent("Hole 1 of 4 · Spring");
    expect(screen.getByRole("timer")).toHaveAccessibleName("20 seconds left");
    const players = within(screen.getByRole("list", { name: "Players" })).getAllByRole("listitem");
    expect(players.map((p) => p.textContent)).toEqual(["You0", "Lola0"]);
    expect(players[0]).toHaveAttribute("aria-current", "true");
    expect(screen.getByRole("status")).toHaveTextContent("Your turn: drag back anywhere, then let go");
    expect(field()).toHaveTextContent("8 left");
  });
  it("ROOM-10: Leave asks first, and says what a host's leaving does", () => {
    fireEvent.click(screen.getByRole("button", { name: "Leave" }));
    const ask = screen.getByRole("region", { name: "Leave the game?" });
    expect(ask).toHaveTextContent("the game ends and the room closes for everyone");
    fireEvent.click(within(ask).getByRole("button", { name: "Keep playing" }));
    expect(room.get().over).toBeNull();
    fireEvent.keyDown(window, { key: "Escape" });
    fireEvent.click(within(screen.getByRole("region", { name: "Leave the game?" })).getByRole("button", { name: "Leave" }));
    expect(room.get().over).toEqual({ why: null });
  });
  it("GOLF-18: every ball has its light ring", () => expect(screen.getByTestId(`ball-${me()}`).className).toContain("rgba(255,255,255"));
});

describe("GOLF-5: a shot", () => {
  it("a drag shows the arrow the other way with its power, and a letting go shoots", async () => {
    drag(0, 85, false);
    expect(screen.getByTestId("aim")).toHaveTextContent("50%");
    expect(screen.getByTestId("aim").style.transform).toMatch(/^rotate\(-1\.57\d+rad\)$/);
    fireEvent.pointerUp(field(), { clientX: 200, clientY: 585, pointerId: 1 });
    expect(play().shots[me()]).toBe(1);
    expect(screen.queryByTestId("aim")).toBeNull();
    drag(0, 85); // not their turn now
    expect(play().shots[me()]).toBe(1);
  });
  it("a drag back to its start, or one the phone calls off, is no shot", () => {
    drag(5, 5);
    drag(0, 100, false);
    fireEvent.pointerCancel(field(), { pointerId: 1 });
    expect(play().shots).toEqual({});
  });
  it("GOLF-14: Lola aims and shoots, and then it's the player's turn again", async () => {
    drag(40, 60);
    await pass(9000);
    expect(play().shots["villager-lola"]).toBe(1);
    await pass(9000);
    expect(play().turn).toBe(me());
    expect(screen.getByRole("status")).toHaveTextContent("Your turn");
    expect(screen.getByTestId("ball-villager-lola")).toBeInTheDocument();
  });
});

describe("GOLF-3, GOLF-11, GOLF-19: what a shot does", () => {
  const smashed = async () => {
    const pots = () => document.querySelectorAll('img[src*="/pot."]').length;
    const before = pots();
    const { tee, things } = courseOf(play());
    const t = things[2]!;
    const angle = Math.atan2(t.y - tee.y, t.x - tee.x);
    // Straight at the left pot.
    drag(-Math.cos(angle) * 120, -Math.sin(angle) * 120);
    let bits = 0;
    for (let i = 0; i < 40; i++) {
      await pass(50);
      bits = Math.max(bits, document.querySelectorAll(".golf-bit").length);
    }
    return { gone: before - pots(), bits };
  };
  it("something smashed flies apart in four", async () => expect(await smashed()).toEqual({ gone: 1, bits: 4 }));
  it("with Reduce motion it just goes", async () => {
    setOn("calm", true);
    expect(await smashed()).toEqual({ gone: 1, bits: 0 });
  });
  it("a hole's scores show and go by themselves; the game's wait for a tap", async () => {
    const sink = () => {
      const p = play();
      const c = courseOf(p);
      return room.move({ angle: 0, power: 0, seconds: 0, broken: [], balls: { ...p.balls, [me()]: { ...c.hole, in: true } } });
    };
    for (let hole = 0; hole < 4; hole++) {
      for (let i = 0; i < 200 && play().turn !== me(); i++) await pass(100);
      expect(sink()).toBe(true);
      await pass(1500);
      if (hole < 3) {
        expect(screen.getByRole("region", { name: `Hole ${hole + 1}` })).toHaveTextContent("Hana");
        await pass(3000);
        expect(screen.queryByRole("region")).toBeNull();
      }
    }
    await pass(20_000);
    expect(screen.getByRole("region", { name: "You win!" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Back to the room" }));
    expect(done).toHaveBeenCalled();
  });
});

describe("GOLF-22: what each thing does, by its edge", () => {
  const edges = () => [...document.querySelectorAll(".golf-edge")].map((el) => [el.getAttribute("data-testid") ?? /([a-z-]+)\.(png|webp)/.exec(el.getAttribute("src")!)![1], /golf-(stops|slows|breaks|back)/.exec(el.className)![1]]);
  it("red stops, yellow slows, green breaks, blue sends back; ice and the fence around have none", () => {
    const seen = new Map<string, string>();
    for (const hole of SEASONS.keys()) {
      room.get().state.play = { ...play(), hole };
      act(() => redraw());
      for (const [what, edge] of edges()) seen.set(what!, edge!);
      expect(screen.getAllByTestId("fence")).toHaveLength(courseOf(play()).fences.length);
      if (hole === 3) expect(screen.getByTestId("ice").className).not.toContain("golf-edge");
    }
    expect(Object.fromEntries(seen)).toMatchObject({ fence: "stops", hay: "stops", "item-stone": "stops", "animal-cow": "stops", "animal-chicken": "stops", soil: "slows", leaves: "slows", pot: "breaks", crate: "breaks", "item-pumpkin": "breaks", snowman: "breaks", pond: "back" });
  });
});
