import { balance } from "@shared/balance";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CART, type CartPlay } from "../src/cart/game";
import { Painter, type Scene } from "../src/cart/paint";
import { nearest, pointAt } from "../src/cart/track";
import CartScreen from "../src/components/cart/CartScreen";
import { clockText, placeText } from "../src/rooms/race";
import { Room } from "../src/rooms/room";
import { setOn } from "../src/switches";
import { Network, Server, depsFor, person, seconds } from "./helpers/pretendPhones";

// Covers docs/design/peachy-cart.md: the screen.

const C = balance.cart;
let room: Room;
const more: Room[] = [];
const done = vi.fn();
const scenes: Scene[] = [];
let near = true;
let hidden = () => {};
const pass = (s: number) => act(async () => void (await seconds(s)));
const hide = () => (hidden(), cleanup());
function show(which: Room) {
  const Shown = () => <CartScreen room={which} view={which.get()} onDone={done} />;
  const { rerender } = render(<Shown />);
  hidden();
  hidden = which.subscribe(() => act(() => rerender(<Shown />)));
}
const deps = (name: string, server = new Server(), network = new Network()) => ({ ...depsFor(name, server, network), games: { "peachy-cart": CART } });
function begin(villagers: ("lola" | "gill" | "daisy")[] = ["lola"]) {
  room = Room.create(deps("Hana"), person("Hana"));
  for (const v of villagers) room.addVillager(v);
  room.pickGame("peachy-cart");
  room.pick("cherry");
  room.start();
  show(room);
}
beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  done.mockClear();
  scenes.length = 0;
  near = true;
  vi.spyOn(Painter, "on").mockReturnValue({ draw: (s: Scene) => (scenes.push(s), new Map(s.carts.slice(1).map((c) => [c.seat, { x: 0.5, y: 0.5, wide: near ? 0.2 : 0.05 }]))) } as unknown as Painter);
});
afterEach(() => {
  hidden();
  for (const r of [room, ...more.splice(0)]) r.pause();
  setOn("calm", false);
  vi.useRealTimers();
});
const cart = () => scenes.at(-1)!.carts[0]!;
const key = (what: "keyDown" | "keyUp", k: string) => fireEvent[what](window, { key: k });
const said = () => screen.getByRole("status").textContent;
const GO = C.countSeconds;

describe("CART-15: the race on the screen", () => {
  it("counts down, then shows the place, the lap, the time and who's near", async () => {
    begin(["lola", "gill"]);
    await pass(0.2);
    expect(said()).toBe("3");
    expect(screen.getByLabelText("Time")).toHaveTextContent("0:00.0");
    await pass(GO);
    expect(said()).toBe("Go!");
    await pass(1.5);
    expect(said()).toBe("");
    expect(screen.getByLabelText("Place")).toHaveTextContent("3rd"); // standing still
    expect(screen.getByText("Lap 1/3")).toBeInTheDocument();
    expect(screen.getByLabelText("Time").textContent).toMatch(/^0:01\.\d$/);
    expect(screen.getByText("Lola")).toHaveStyle({ opacity: "1" });
    expect(cart()).toMatchObject({ seat: room.get().me, fruit: "cherry" });
    expect(document.querySelectorAll("circle")).toHaveLength(3);
    near = false;
    await pass(0.1);
    expect(screen.getByText("Lola")).toHaveStyle({ opacity: "0" });
  });
  it("CART-8: the buttons drive, and CART-16: Select moves the camera and the menu stops nothing", async () => {
    begin();
    await pass(GO + 0.1);
    const { x, y, heading } = cart();
    key("keyDown", "x");
    key("keyDown", "ArrowRight");
    await pass(1);
    expect(Math.hypot(cart().x - x, cart().y - y)).toBeGreaterThan(20);
    expect(cart().heading).toBeGreaterThan(heading + 0.3);
    expect(scenes.at(-1)!.far).toBe(false);
    key("keyDown", "Shift");
    await pass(0.1);
    expect(scenes.at(-1)!.far).toBe(true);
    key("keyDown", "Enter");
    expect(screen.getByRole("region", { name: "Peachy Cart" })).toHaveTextContent("The race goes on.");
    const before = screen.getByLabelText("Time").textContent;
    await pass(1);
    expect(screen.getByLabelText("Time").textContent).not.toBe(before);
  });
  it("LIBUI-11: Rules is in the menu, and ROOM-10: Leave asks first", async () => {
    begin();
    key("keyDown", "Enter");
    fireEvent.click(screen.getByRole("button", { name: "Rules" }));
    expect(screen.getByRole("dialog", { name: "How to play Peachy Cart" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Leave" }));
    expect(screen.getByRole("region", { name: "Leave the game?" })).toHaveTextContent("You're the host");
    fireEvent.click(screen.getByRole("button", { name: "Leave" }));
    expect(room.get().over).not.toBeNull();
  });
  it("CART-12: says it when you drive the wrong way", async () => {
    begin();
    await pass(GO + 0.1);
    key("keyDown", "x");
    key("keyDown", "ArrowRight");
    let seen = false;
    for (let i = 0; i < 30 && !seen; i++) {
      await pass(0.1);
      seen = said() === "Wrong way!";
    }
    expect(seen).toBe(true);
  });
  it("CART-18: on grass the cart shakes, but not with Reduce motion", async () => {
    begin();
    await pass(GO + 0.1);
    key("keyDown", "x");
    key("keyDown", "ArrowLeft");
    let shook = false;
    for (let i = 0; i < 40 && !shook; i++) {
      await pass(0.1);
      shook = cart().shaking;
    }
    expect(shook).toBe(true);
    setOn("calm", true);
    await pass(0.1);
    expect(cart().shaking).toBe(false);
  });
});

describe("CART-17: the end", () => {
  it("shows everyone's place and time, and goes back to the room", async () => {
    begin(["lola", "daisy"]);
    await pass(GO + 1);
    act(() => room.report({ ms: 55230 }));
    const results = screen.getByRole("region", { name: "You won!" });
    const rows = within(within(results).getByRole("list", { name: "Results" })).getAllByRole("listitem");
    expect(rows.map((r) => r.textContent)).toEqual([expect.stringMatching(/^1You0:55\.23$/), expect.stringMatching(/^2Lola1:0\d\.\d\d$/), expect.stringMatching(/^3Daisy1:\d\d\.\d\d$/)]);
    fireEvent.click(within(results).getByRole("button", { name: "Back to the room" }));
    key("keyDown", "Escape");
    expect(done).toHaveBeenCalledTimes(2);
  });
  it("a whole race, driven to the line, is timed and told by itself", async () => {
    begin(["daisy"]);
    await pass(GO + 0.1);
    key("keyDown", "x");
    // Steers by the line, as a thumb would.
    for (let i = 0; i < 1200 && room.get().state.play; i++) {
      const { x, y, heading } = cart();
      const p = pointAt(nearest(x, y).i + 14);
      const off = Math.atan2(Math.sin(Math.atan2(p.y - y, p.x - x) - heading), Math.cos(Math.atan2(p.y - y, p.x - x) - heading));
      key(off > 0.12 ? "keyDown" : "keyUp", "ArrowRight");
      key(off < -0.12 ? "keyDown" : "keyUp", "ArrowLeft");
      await pass(0.1);
    }
    const last = room.get().state.last as CartPlay;
    expect(last.times[room.get().me]).toBeGreaterThan(50_000);
    expect(last.times[room.get().me]).toBeLessThan(80_000);
    expect(screen.getByRole("list", { name: "Results" })).toHaveTextContent("Daisy");
  }, 60_000);
  it("a friend who has finished waits for the others, and out of time says so", async () => {
    const server = new Server();
    const network = new Network();
    room = Room.create(deps("Hana", server, network), person("Hana"));
    await room.showCode();
    const joining = Room.join(deps("Ana", server, network), person("Ana"), "abc234");
    await seconds(8);
    const ana = await joining;
    more.push(ana);
    await seconds(1);
    room.pickGame("peachy-cart");
    room.start();
    await seconds(0.1);
    show(ana);
    await pass(GO + 1);
    act(() => room.report({ ms: 60000 }));
    await pass(1);
    expect(screen.queryByRole("list", { name: "Results" })).toBeNull(); // still driving
    await pass(C.finishSeconds + 1);
    const results = screen.getByRole("region", { name: "Time's up" });
    expect(results).toHaveTextContent("Hana1:00.00");
    expect(results).toHaveTextContent("You" + "Didn't finish");
    // Another: this time Ana is first, and waits.
    hide();
    room.pickGame("peachy-cart");
    room.start();
    await seconds(0.1);
    show(ana);
    await pass(1);
    expect(said()).toMatch(/[23]/);
    act(() => ana.report({ ms: 59000 }));
    await pass(0.2);
    expect(ana.get().state.play).toMatchObject({ times: { [ana.get().me]: 59000 } });
    // Opened again after finishing.
    hide();
    show(ana);
    await pass(0.2);
    const waiting = screen.getByRole("region", { name: "You won!" });
    expect(waiting).toHaveTextContent("Waiting for the others.");
    expect(waiting).toHaveTextContent("HanaRacing");
    key("keyDown", "Escape");
    expect(done).not.toHaveBeenCalled();
    fireEvent.click(within(waiting).getByRole("button", { name: "Leave" }));
    expect(screen.getByRole("region", { name: "Leave the game?" })).toHaveTextContent("The others race on.");
    fireEvent.click(screen.getByRole("button", { name: "Keep playing" }));
    expect(screen.queryByRole("region", { name: "Leave the game?" })).toBeNull();
  });
  it("writes times and places as people do", () => {
    expect([clockText(61239), clockText(5000), clockText(-4), clockText(61239, 1)]).toEqual(["1:01.23", "0:05.00", "0:00.00", "1:01.2"]);
    expect([1, 2, 3, 4, 8].map(placeText)).toEqual(["1st", "2nd", "3rd", "4th", "8th"]);
  });
});
