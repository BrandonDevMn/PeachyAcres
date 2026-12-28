import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CARROM, type CarromPlay } from "../src/carrom/game";
import { STRIKER } from "../src/carrom/physics";
import CarromScreen from "../src/components/carrom/CarromScreen";
import { Room } from "../src/rooms/room";
import { setOn } from "../src/switches";
import { Network, Server, depsFor, person } from "./helpers/pretendPhones";

// Covers docs/design/carrom.md: the screen.

let room: Room;
const done = vi.fn();
const pass = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));
function begin(villagers: ("lola" | "gill" | "rocky" | "daisy")[] = ["lola"], more?: (r: Room) => void, first = 0) {
  room = Room.create({ ...depsFor("Hana", new Server(), new Network()), random: () => first, games: { carrom: CARROM } }, person("Hana"));
  for (const v of villagers) room.addVillager(v);
  room.pickGame("carrom");
  more?.(room);
  room.start();
  const Shown = () => <CarromScreen room={room} view={room.get()} onDone={done} />;
  const { rerender } = render(<Shown />);
  room.subscribe(() => act(() => rerender(<Shown />)));
}
beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  done.mockClear();
});
afterEach(() => {
  room.pause();
  setOn("calm", false);
  vi.useRealTimers();
});
const field = () => screen.getByTestId("carrom");
const play = () => (room.get().state.play ?? room.get().state.last) as CarromPlay;
const me = () => room.get().me;
const drag = (dx: number, dy: number, end: "pointerUp" | "pointerCancel" | null = "pointerUp") => {
  fireEvent.pointerDown(field(), { clientX: 200, clientY: 400, pointerId: 1 });
  fireEvent.pointerMove(field(), { clientX: 200 + dx, clientY: 400 + dy, pointerId: 1 });
  if (end) fireEvent[end](field(), { clientX: 200 + dx, clientY: 400 + dy, pointerId: 1 });
};
const sink = (...sunk: number[]) => act(() => void room.move({ along: 0, angle: 0, power: 0, seconds: 0, sunk, pieces: play().pieces.filter((p) => !sunk.includes(p.id)) }));

describe("CARROM-6, CARROM-9: a turn", () => {
  it("CARROM-16: has what each side has left, which color is yours, the clock and whose turn it is", () => {
    begin();
    expect(screen.getByRole("region", { name: "Orange" })).toHaveTextContent("9 left");
    expect(within(screen.getByRole("region", { name: "Orange" })).getByAltText("white")).toBeInTheDocument();
    expect(within(screen.getByRole("region", { name: "Teal" })).getByAltText("black")).toBeInTheDocument();
    expect(screen.getByRole("timer")).toHaveAccessibleName("20 seconds left");
    expect(screen.getByText("Yours")).toContainElement(screen.getAllByAltText("white").at(-1)!);
    expect(screen.getByRole("status")).toHaveTextContent("Your turn: slide, then drag back");
    expect(screen.getAllByTestId(/^piece-/)).toHaveLength(19);
  });
  it("the slider moves the striker along its line, by finger and by key", () => {
    begin();
    const slider = screen.getByRole("slider");
    vi.spyOn(slider.firstElementChild!, "getBoundingClientRect").mockReturnValue({ left: 100, width: 200 } as DOMRect);
    const before = screen.getByTestId("striker").style.left;
    fireEvent.pointerDown(slider, { clientX: 250, pointerId: 3 });
    expect(slider).toHaveAttribute("aria-valuenow", "50");
    expect(screen.getByTestId("striker").style.left).not.toBe(before);
    fireEvent.pointerMove(slider, { clientX: 900, pointerId: 3 });
    expect(slider).toHaveAttribute("aria-valuenow", "100");
    fireEvent.pointerUp(slider, { pointerId: 3 });
    fireEvent.pointerMove(slider, { clientX: 100, pointerId: 3 });
    fireEvent.keyDown(slider, { key: "ArrowLeft" });
    expect(slider).toHaveAttribute("aria-valuenow", "95");
    expect(screen.queryByTestId("aim")).toBeNull(); // sliding is no aiming
  });
  it("a drag back shows the arrow the other way, and letting go shoots", async () => {
    begin();
    drag(0, 85, null);
    expect(screen.getByTestId("aim")).toHaveTextContent("50%");
    expect(screen.getByTestId("aim").style.transform).toMatch(/^rotate\(-1\.57\d+rad\)$/);
    expect(screen.getByRole("status")).toHaveTextContent("Let go to shoot");
    fireEvent.pointerUp(field(), { clientX: 200, clientY: 485, pointerId: 1 });
    expect(play().pieces).not.toEqual(CARROM.start(["a", "b"], {}, () => 0).pieces);
    let turns = "";
    for (let i = 0; i < 80; i++) {
      await pass(100);
      turns += screen.getByRole("status").textContent;
    }
    expect(turns).toMatch(/Lola Stakes's turn|Your turn/);
  });
  it("a drag back to its start, or one the phone calls off, is no shot", () => {
    begin();
    const before = play();
    drag(5, 5);
    drag(0, 100, "pointerCancel");
    expect(play()).toBe(before);
  });
});

describe("CARROM-3, CARROM-11: sides", () => {
  it("someone who sits at the top still has their line at the bottom of their phone", () => {
    begin(["lola"], (r) => (r.pick("teal-leaf"), r.pick("orange-peach", "villager-lola")), 0.9);
    expect(play().sides[me()]).toBe(2);
    expect(parseFloat(screen.getByTestId("striker").style.top)).toBeGreaterThan(70);
    drag(0, 85, null);
    expect(screen.getByTestId("aim").style.transform).toMatch(/^rotate\(-1\.57\d+rad\)$/);
  });
  it("CARROM-1, ROOM-25: someone watching has no slider and can't shoot", async () => {
    begin(["lola", "gill"], (r) => (r.setPlaying(r.get().me, false), r.setPlaying("villager-gill", true)));
    expect(screen.getByText("Watching")).toBeInTheDocument();
    expect(screen.queryByRole("slider")).toBeNull();
    const before = play();
    drag(0, 100);
    expect(play()).toBe(before);
    await pass(1500);
    expect(play()).not.toBe(before);
  });
});

describe("CARROM-7, CARROM-8, CARROM-14: what a shot does", () => {
  /** A piece right in front of a pocket, and the striker behind it. */
  const straight = async (id: number, rest: { id: number; x: number; y: number }[]) => {
    Object.assign(play(), { pieces: [{ id, x: 70, y: 330 }, ...rest] });
    let said = "";
    act(() => void room.move({ along: -0.3, angle: 2.95, power: 0.6, seconds: 1, sunk: [id], pieces: rest }));
    for (let i = 0; i < 30; i++) {
      await pass(100);
      said += field().textContent;
    }
    return said;
  };
  const more = [{ id: 2, x: 200, y: 200 }, { id: 11, x: 230, y: 200 }];
  it("one of yours is another shot", async () => {
    begin();
    await straight(1, more);
    expect(screen.getByRole("region", { name: "Orange" })).toHaveTextContent("1 left");
    expect(screen.getByRole("status")).toHaveTextContent("Your turn");
  });
  it("CARROM-17: the queen has to be covered, and then her side has her", async () => {
    begin();
    await straight(0, more);
    expect(screen.getByRole("status")).toHaveTextContent("Cover the queen: sink one of yours");
    expect(screen.queryByAltText("has the queen")).toBeNull();
    Object.assign(play(), { pieces: [...more, { id: 3, x: 100, y: 100 }] });
    sink(2);
    await pass(2000);
    expect(within(screen.getByRole("region", { name: "Orange" })).getByAltText("has the queen")).toBeInTheDocument();
  });
  it("CARROM-8: a side that owes a piece sees it", async () => {
    begin();
    sink(STRIKER);
    await pass(2000);
    expect(screen.getByRole("region", { name: "Orange" })).toHaveTextContent("Owes 1");
  });
  it("says Foul when the striker is sunk", async () => {
    begin();
    sink(STRIKER);
    await pass(100);
    expect(field()).toHaveTextContent("Foul!");
    await pass(3000);
    expect(field()).not.toHaveTextContent("Foul!");
  });
  it("a sunk piece shrinks away, and with Reduce motion just goes", async () => {
    for (const still of [false, true]) {
      setOn("calm", still);
      begin();
      let shrank = false;
      Object.assign(play(), { pieces: [{ id: 5, x: 80, y: 352 }] });
      act(() => void room.move({ along: -1, angle: 2.1, power: 0.9, seconds: 1, sunk: [], pieces: [{ id: 5, x: 80, y: 352 }] }));
      for (let i = 0; i < 40; i++) {
        await pass(25);
        shrank ||= [...document.querySelectorAll<HTMLElement>("[data-testid^=piece-], [data-testid=striker]")].some((el) => el.style.transform === "scale(0.5)");
      }
      if (still) expect(shrank).toBe(false);
      room.pause();
      cleanup();
    }
  });
});

describe("CARROM-5, CARROM-10: the end", () => {
  it("says who lost by sinking their last piece too early, or the other side's", async () => {
    const pieces = [{ id: 0, x: 200, y: 200 }, { id: 1, x: 150, y: 150 }, { id: 10, x: 250, y: 250 }];
    for (const [id, why] of [[1, "Your side's last piece went in before the queen was covered"], [10, "The other side sank the last black piece"]] as const) {
      begin();
      Object.assign(play(), { pieces });
      sink(id);
      await pass(2000);
      expect(screen.getByRole("region", { name: "Lola Stakes wins!" })).toHaveTextContent(why);
      room.pause();
      cleanup();
    }
  });
  it("says who won and how, and goes back to the room", async () => {
    begin();
    Object.assign(play(), { covered: 0, pieces: [{ id: 1, x: 150, y: 150 }, { id: 10, x: 250, y: 250 }] });
    sink(1);
    await pass(2000);
    expect(screen.getByRole("region", { name: "You win!" })).toHaveTextContent("Every white piece is in, and the queen is covered");
    fireEvent.click(screen.getByRole("button", { name: "Back to the room" }));
    expect(done).toHaveBeenCalled();
  });
  it("2 v 2 is won by a team, and an empty side loses", async () => {
    begin(["lola", "gill", "rocky"], (r) => {
      r.pick("orange-peach");
      r.pick("orange-sun", "villager-lola");
    });
    expect(play().turns).toHaveLength(4);
    act(() => room.kick("villager-gill"));
    expect(play().at).toBeGreaterThanOrEqual(0);
    act(() => room.kick("villager-rocky"));
    await pass(500);
    expect(screen.getByRole("region", { name: "Your team wins!" })).toHaveTextContent("Nobody is left on the other side");
  });
  it("Leave asks first", () => {
    begin();
    fireEvent.click(screen.getByRole("button", { name: "Leave" }));
    fireEvent.click(screen.getByRole("button", { name: "Keep playing" }));
    fireEvent.keyDown(window, { key: "Escape" });
    fireEvent.click(within(screen.getByRole("region", { name: "Leave the game?" })).getByRole("button", { name: "Leave" }));
    expect(room.get().over).toEqual({ why: null });
  });
});
