import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CHESS, type ChessPlay } from "../src/chess/game";
import ChessScreen from "../src/components/chess/ChessScreen";
import { Room } from "../src/rooms/room";
import { setOn } from "../src/switches";
import { Network, Server, depsFor, person } from "./helpers/pretendPhones";

// Covers docs/design/chess.md: the screen.

let room: Room;
let redraw = () => {};
const done = vi.fn();
const pass = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));

function begin(side: "w" | "b" | null) {
  room = Room.create({ ...depsFor("Hana", new Server(), new Network()), games: { chess: CHESS } }, person("Hana"));
  room.addVillager("lola");
  room.addVillager("gill");
  room.pickGame("chess");
  if (side) room.pick(side);
  else {
    room.setPlaying(room.get().me, false);
    room.setPlaying("villager-gill", true);
    room.pick("w", "villager-lola");
  }
  room.start();
  const Shown = () => <ChessScreen room={room} view={room.get()} onDone={done} />;
  const { rerender } = render(<Shown />);
  redraw = () => rerender(<Shown />);
  room.subscribe(() => act(() => redraw()));
  vi.spyOn(screen.getByRole("group", { name: "Board" }), "getBoundingClientRect").mockReturnValue({ left: 0, top: 0, width: 800, height: 800 } as DOMRect);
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
const square = (name: string) => screen.getByRole("button", { name: new RegExp(`^${name}\\b`) });
const tap = (name: string) => fireEvent.click(square(name));
const play = () => room.get().state.play as ChessPlay;
const status = () => screen.getByRole("status").textContent;
/** Puts a position on the board, with the player to move. */
const put = (rows: Record<number, string>) => {
  const board = Array.from({ length: 8 }, (_, i) => rows[8 - i] ?? "........").join("");
  const p = play();
  (room.get().state as { play: ChessPlay }).play = { ...p, now: { ...p.now, board, castle: "" } };
  act(() => redraw());
};

describe("CHESS-7: moving", () => {
  it("a tap marks where a piece can go, and a tap there moves it; the last move is marked", async () => {
    begin("w");
    expect(status()).toBe("Your turn");
    expect(screen.getByRole("timer")).toHaveAccessibleName("60 seconds left");
    tap("e2");
    expect(screen.getAllByTestId("target")).toHaveLength(2);
    tap("d2");
    expect(square("d4")).toHaveAccessibleName("d4, can go here");
    tap("d2");
    expect(screen.queryByTestId("target")).toBeNull();
    tap("e7"); // not yours
    expect(screen.queryByTestId("target")).toBeNull();
    tap("e2");
    tap("e4");
    expect(square("e4")).toHaveAccessibleName("e4, White pawn");
    expect(screen.getAllByTestId("last-move")).toHaveLength(2);
    expect(status()).toBe("Lola Stakes's turn");
    expect(screen.getByRole("button", { name: "Resign" })).toBeDisabled();
    await pass(2000);
    expect(status()).toBe("Your turn");
  });
  it("a drag moves it too, and one to a wrong square puts it back", () => {
    begin("w");
    const drag = (from: string, x: number, y: number, up: "pointerUp" | "pointerCancel" = "pointerUp") => {
      fireEvent.pointerDown(square(from), { clientX: 450, clientY: 650, pointerId: 1, buttons: 1 });
      fireEvent.pointerMove(square(from), { clientX: x, clientY: y, pointerId: 1, buttons: 1 });
      fireEvent[up](square(from), { clientX: x, clientY: y, pointerId: 1 });
      fireEvent.click(square(from));
    };
    drag("e2", 450, 250);
    drag("e2", 450, 450, "pointerCancel");
    drag("e2", 950, 450);
    expect(play().last).toBeNull();
    drag("e2", 450, 450);
    expect(play().last).toEqual({ from: 52, to: 36 });
    // Dragged there: no sliding.
    expect(document.querySelector(".chess-slide")).toBeNull();
  });
  it("a king in check is marked, and said", () => {
    begin("w");
    put({ 8: "....k...", 1: "....r..K" });
    expect(status()).toBe("Check! Your turn");
    expect(within(square("h1")).getByTestId("check")).toBeInTheDocument();
  });
});

describe("CHESS-3: a pawn at the end", () => {
  it("asks what to become, and can be taken back", () => {
    begin("w");
    put({ 7: "P.......", 6: ".......k", 1: ".......K" });
    tap("a7");
    tap("a8");
    const ask = screen.getByRole("region", { name: "What does your pawn become?" });
    expect(within(ask).getAllByRole("button").map((b) => b.textContent)).toEqual(["queen", "rook", "bishop", "knight", "Take it back"]);
    fireEvent.click(within(ask).getByRole("button", { name: "Take it back" }));
    tap("a7");
    tap("a8");
    fireEvent.click(screen.getByRole("button", { name: "knight" }));
    expect(square("a8")).toHaveAccessibleName("a8, White knight");
  });
});

describe("CHESS-8, ROOM-25: whose side the board is seen from", () => {
  const first = () => within(screen.getByRole("group", { name: "Board" })).getAllByRole("button")[0];
  it("White's for White, Black's for Black", () => {
    begin("w");
    expect(first()).toHaveAccessibleName("a8, Black rook");
  });
  it("Black's", async () => {
    begin("b");
    expect(first()).toHaveAccessibleName("h1, White rook");
    await pass(1100);
    expect(document.querySelectorAll(".chess-slide")).toHaveLength(1);
    expect(status()).toBe("Your turn");
  });
  it("CHESS-12: with Reduce motion nothing slides", async () => {
    setOn("calm", true);
    begin("b");
    await pass(1100);
    expect(play().last).not.toBeNull();
    expect(document.querySelector(".chess-slide")).toBeNull();
  });
  it("someone watching sees White's, says so, and can't move", async () => {
    begin(null);
    expect(screen.getByText("Watching")).toBeInTheDocument();
    expect(first()).toHaveAccessibleName("a8, Black rook");
    expect(screen.queryByRole("button", { name: "Resign" })).toBeNull();
    tap("e2");
    expect(screen.queryByTestId("target")).toBeNull();
    await pass(3000);
    expect(play().last).not.toBeNull();
  });
});

describe("CHESS-6, CHESS-9, CHESS-11: the rest", () => {
  it("what was taken is beside whoever took it", () => {
    begin("w");
    expect(within(screen.getByRole("group", { name: "White" })).getByRole("img", { name: "Took nothing" })).toBeInTheDocument();
    put({ 8: "....k...", 4: "...q....", 1: "...R...K" });
    tap("d1");
    tap("d4");
    expect(within(screen.getByRole("group", { name: "White" })).getByRole("img", { name: "Took queen" })).toBeInTheDocument();
  });
  it("Resign asks first, and the end says who won and why", async () => {
    begin("w");
    fireEvent.click(screen.getByRole("button", { name: "Resign" }));
    fireEvent.click(screen.getByRole("button", { name: "Keep playing" }));
    expect(play().end).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Resign" }));
    fireEvent.click(within(screen.getByRole("region", { name: "Resign?" })).getByRole("button", { name: "Resign" }));
    await pass(1000);
    expect(screen.getByRole("region", { name: "Lola Stakes wins!" })).toHaveTextContent("Resigned");
    fireEvent.click(screen.getByRole("button", { name: "Back to the room" }));
    expect(done).toHaveBeenCalled();
  });
  it("a villager taken out of the room loses, and running out of time does too", async () => {
    begin("w");
    act(() => room.kick("villager-lola"));
    await pass(1000);
    expect(screen.getByRole("region", { name: "You win!" })).toHaveTextContent("Left");
  });
  it("CHESS-4: a minute gone is a game lost", async () => {
    begin("w");
    await pass(61_000);
    await pass(1000);
    expect(screen.getByRole("region", { name: "Lola Stakes wins!" })).toHaveTextContent("Out of time");
  });
  it("Escape asks before leaving", () => {
    begin("w");
    fireEvent.keyDown(window, { key: "Escape" });
    fireEvent.click(screen.getByRole("button", { name: "Keep playing" }));
    fireEvent.click(screen.getByRole("button", { name: "Leave" }));
    expect(screen.getByRole("region", { name: "Leave the game?" })).toBeInTheDocument();
  });
});
