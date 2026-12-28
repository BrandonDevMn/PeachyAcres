import { readFileSync } from "node:fs";
import path from "node:path";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import TrainScreen from "../src/components/train/TrainScreen";
import { Room } from "../src/rooms/room";
import { type Domino, MEXICAN, TRAIN, type TrainPlay } from "../src/train/game";
import { Network, Server, depsFor, person } from "./helpers/pretendPhones";

// Covers docs/design/mexican-train.md: the screen.

let room: Room;
let redraw = () => {};
const done = vi.fn();
const pass = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));
const lola = "villager-lola";
const gill = "villager-gill";
/** Hana first, with a table everybody knows: the double-6 in the middle. */
function begin(more: Partial<TrainPlay> = {}, hands: Record<string, readonly Domino[]> = {}) {
  const start = (seats: readonly string[]): TrainPlay => {
    const held: Record<string, readonly Domino[]> = { [seats[0]!]: [[6, 9], [1, 2], [6, 6]], [lola]: [[3, 6], [1, 1]], [gill]: [[0, 4], [5, 5]] };
    for (const [s, h] of Object.entries(hands)) held[s === "me" ? seats[0]! : s] = h;
    const boneyard = more.boneyard ?? [[7, 8], [10, 11]];
    return {
      seats, left: [], center: 6, trains: Object.fromEntries([...seats, MEXICAN].map((s) => [s, []])), open: [], shuffle: false, turn: seats[0]!, cover: null, last: null, winner: null,
      ...more, hands: held, counts: Object.fromEntries(Object.entries(held).map(([s, h]) => [s, h.length])), boneyard, boneyardCount: boneyard.length,
    };
  };
  room = Room.create({ ...depsFor("Hana", new Server(), new Network()), random: () => 0.3, games: { "mexican-train": { ...TRAIN, start } } }, person("Hana"));
  room.addVillager("lola");
  room.addVillager("gill");
  room.pickGame("mexican-train");
  room.pick("plum");
  room.start();
  const Shown = () => <TrainScreen room={room} view={room.get()} onDone={done} />;
  const { rerender } = render(<Shown />);
  redraw = () => rerender(<Shown />);
  room.subscribe(() => act(() => redraw()));
}
beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  done.mockClear();
});
afterEach(() => {
  room.pause();
  vi.useRealTimers();
});
const play = () => (room.get().state.play ?? room.get().state.last) as TrainPlay;
const me = () => room.get().me;
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const status = () => screen.getByRole("status").textContent;
const rows = () => within(screen.getByRole("list", { name: "Trains" })).getAllByRole("listitem");

describe("TRAIN-20: the trains", () => {
  it("are rows, yours first and then the Mexican Train, with how many are left, the newest dominoes and the end to match", () => {
    begin({ open: [lola] });
    expect(rows().map((r) => r.textContent)).toEqual(["You3 left6", "MexicanFor all6", "Lola2 left6", "Gill2 left6"]);
    expect(rows()[0]).toHaveAttribute("aria-current", "true");
    expect(button(/^Lola Stakes's train/)).toHaveAccessibleName("Lola Stakes's train, ends in 6, open, 2 left to play");
    expect(button(/^Gill Netter's train/)).toHaveAccessibleName("Gill Netter's train, ends in 6, closed, 2 left to play");
    const signals = rows().map((r) => [...r.querySelectorAll("img")].some((i) => i.getAttribute("src")!.includes("signal-open")));
    expect(signals).toEqual([false, true, true, false]);
    expect(rows()[0]!.querySelector("img")!.getAttribute("src")).toContain("engine-plum");
    expect(screen.getByRole("img", { name: "In the middle: double 6" })).toBeInTheDocument();
    expect(screen.getByLabelText("2 in the boneyard")).toHaveTextContent("2 left");
  });
  it("a tap on one shows all of it", () => {
    begin({ trains: { [lola]: [[6, 1], [1, 0], [0, 7], [7, 7], [7, 4]], [gill]: [], [MEXICAN]: [] } as never });
    // This phone's player has no train in that table: put it back.
    (room.get().state as { play: TrainPlay }).play = { ...play(), trains: { ...play().trains, [me()]: [] } };
    act(() => redraw());
    expect(rows()[2]).toHaveTextContent("+2");
    fireEvent.click(button(/^Lola Stakes's train/));
    const all = within(screen.getByRole("list", { name: "Dominoes on it" })).getAllByRole("img");
    expect(all.map((d) => d.getAttribute("aria-label"))).toEqual(["6 and 1", "1 and 0", "0 and 7", "double 7", "7 and 4"]);
    fireEvent.click(button("Close"));
    expect(screen.queryByRole("list", { name: "Dominoes on it" })).toBeNull();
    fireEvent.click(button(/^Gill Netter's train/));
    expect(screen.getByText(/Nobody has played on it yet/)).toBeInTheDocument();
  });
});

describe("TRAIN-21: playing", () => {
  it("only what fits is raised; a tap on it lights up the trains it fits, and a tap on one plays it", () => {
    begin();
    expect(status()).toBe("Your turn");
    expect(button("1 and 2")).toBeDisabled();
    expect(button("Tap a domino that's raised")).toBeDisabled();
    expect(screen.queryByRole("button", { name: /^Play / })).toBeNull();
    fireEvent.click(button("6 and 9, fits"));
    expect(button("Tap a train that's lit up")).toBeDisabled();
    expect(screen.getAllByRole("button", { name: /^Play / }).map((b) => b.getAttribute("aria-label")!.split(",")[0])).toEqual(["Play 6 and 9 on your train", "Play 6 and 9 on the Mexican Train"]);
    fireEvent.click(button("6 and 9, fits"));
    expect(screen.queryByRole("button", { name: /^Play / })).toBeNull();
    fireEvent.click(button("6 and 9, fits"));
    fireEvent.click(button(/^Play 6 and 9 on the Mexican Train/));
    expect(play().trains[MEXICAN]).toEqual([[6, 9]]);
    expect(status()).toBe("Lola Stakes's turnYou played 6 and 9 on the Mexican Train");
    expect(button("Wait for your turn")).toBeDisabled();
    expect(button("1 and 2")).toBeDisabled();
  });
  it("TRAIN-8: draws when nothing fits, and says what came of it", async () => {
    begin({}, { me: [[1, 2], [2, 2]] });
    expect(status()).toBe("Nothing you have fits");
    fireEvent.click(button("Draw a domino"));
    expect(status()).toBe("Lola Stakes's turnYou drew 7 and 8. Your train is open");
    await pass(3000);
    expect(status()).not.toContain("10 and 11"); // what Gill drew
  });
  it("TRAIN-8: a drawn one that fits is yours to play, whichever train you like", () => {
    begin({ boneyard: [[6, 7]] }, { me: [[1, 2], [2, 2]] });
    fireEvent.click(button("Draw a domino"));
    expect(status()).toBe("You drew 6 and 7, and it fitsYou drew one");
    fireEvent.click(button("6 and 7, fits"));
    expect(screen.getAllByRole("button", { name: /^Play / })).toHaveLength(2);
  });
  it("passes with an empty boneyard", () => {
    begin({ boneyard: [] }, { me: [[1, 2]] });
    fireEvent.click(button("Pass: the boneyard is empty"));
    expect(status()).toBe("Lola Stakes's turnYou passed. Your train is open");
  });
  it("TRAIN-22: a double that waits is said on its train and above", () => {
    begin();
    fireEvent.click(button("double 6, fits"));
    fireEvent.click(button(/^Play double 6 on your train/));
    expect(rows()[0]).toHaveTextContent("Cover the double");
    expect(status()).toContain("Cover the double on your train");
    expect(rows()[1]).not.toHaveTextContent("Cover the double");
  });
});

describe("TRAIN-18: what's hidden", () => {
  it("only your own dominoes are on the screen until the end, when everyone's are", () => {
    begin({}, { me: [[6, 9]] });
    expect(within(screen.getByRole("list", { name: "Your dominoes" })).getAllByRole("button")).toHaveLength(1);
    expect(document.body.innerHTML).not.toMatch(/0 and 4|3 and 6/);
    fireEvent.click(button("6 and 9, fits"));
    fireEvent.click(button(/^Play 6 and 9 on your train/));
    // TRAIN-14, TRAIN-16.
    expect(screen.getByRole("region", { name: "You won!" })).toHaveTextContent("You played your last domino.");
    const results = within(screen.getByRole("list", { name: "Results" })).getAllByRole("listitem");
    expect(results.map((r) => r.textContent)).toEqual(["1YouOut", "2Lola11 dots", "3Gill14 dots"]);
    expect(within(results[2]!).getAllByRole("img").map((d) => d.getAttribute("aria-label"))).toEqual(expect.arrayContaining(["0 and 4", "double 5"]));
    fireEvent.click(button("Back to the room"));
    expect(done).toHaveBeenCalledOnce();
  });
  it("TRAIN-15: says so when nobody could play any more, and who shares the win", () => {
    begin({ boneyard: [] }, { me: [[1, 2]], [lola]: [[0, 3]], [gill]: [[5, 5]] });
    fireEvent.click(button("Pass: the boneyard is empty"));
    expect(screen.getByRole("region", { name: "You share the win!" })).toHaveTextContent("Nobody could play any more. The fewest dots win.");
  });
});

describe("the rest", () => {
  it("TRAIN-10: the clock runs out, and your train opens", async () => {
    begin();
    expect(screen.getByRole("timer")).toHaveAccessibleName("30 seconds left");
    await pass(30_100);
    expect(play().open).toContain(me());
  });
  it("ROOM-10: leaving asks first", () => {
    begin();
    fireEvent.click(button("Leave"));
    expect(screen.getByRole("region", { name: "Leave the game?" })).toBeInTheDocument();
    fireEvent.click(button("Keep playing"));
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.getByRole("region", { name: "Leave the game?" })).toBeInTheDocument();
  });
  it("TRAIN-23: with Reduce motion dominoes don't slide", () => {
    const css = readFileSync(path.resolve(import.meta.dirname, "../src/index.css"), "utf8");
    expect(css).toMatch(/html\.calm \{\s*\.poker-in,\s*\.domino-in \{ animation: none; \}/);
  });
});
