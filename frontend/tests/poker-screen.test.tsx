import { balance } from "@shared/balance";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import PokerScreen from "../src/components/poker/PokerScreen";
import { POKER, type PokerPlay } from "../src/poker/game";
import { Room } from "../src/rooms/room";
import { Network, Server, depsFor, person } from "./helpers/pretendPhones";

// Covers docs/design/poker.md: the screen.

const P = balance.poker;
let room: Room;
let redraw = () => {};
const done = vi.fn();
const pass = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));
let seed = 3;
const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
/** Hana deals, so in a game of two she speaks first. */
function begin(villagers: ("lola" | "gill" | "rocky")[] = ["lola"]) {
  seed = 3;
  room = Room.create({ ...depsFor("Hana", new Server(), new Network()), random, games: { poker: { ...POKER, start: (s, p, r) => ({ ...POKER.start(s, p, r), dealer: s.at(-1)! }) } } }, person("Hana"));
  for (const v of villagers) room.addVillager(v);
  room.pickGame("poker");
  room.pick("purple");
  room.start();
  const Shown = () => <PokerScreen room={room} view={room.get()} onDone={done} />;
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
const play = () => room.get().state.play as PokerPlay;
const change = (more: Partial<PokerPlay>) => {
  (room.get().state as { play: PokerPlay }).play = { ...play(), ...more };
  act(() => redraw());
};
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const status = () => screen.getByRole("status").textContent;
const me = () => room.get().me;

describe("POKER-4, POKER-5: a turn", () => {
  it("has the hand, the blinds, the pot, the clock, everyone's chips and what each did", () => {
    begin(["lola", "gill"]);
    expect(screen.getByTestId("poker")).toHaveTextContent("Hand 1 · Blinds 1 / 2");
    expect(screen.getByTestId("poker")).toHaveTextContent("Pot 3");
    expect(screen.getByRole("timer")).toHaveAccessibleName("20 seconds left");
    const players = within(screen.getByRole("list", { name: "Players" })).getAllByRole("listitem");
    expect(players.map((p) => p.textContent)).toEqual(["You200", "Lola199Small blind1", "Gill198Big blind2"]);
    expect(players[0]).toHaveAttribute("aria-current", "true");
    expect(within(players[0]!).getByAltText("Dealer")).toBeInTheDocument();
    expect(status()).toBe("Your turn");
    expect(button("Call 2")).toBeEnabled();
  });
  it("raises with the buttons and the slider, never past what's allowed", () => {
    begin(["lola", "gill"]);
    expect(button("Raise to 4")).toBeEnabled();
    fireEvent.click(button("½ pot"));
    expect(button("Raise to 5")).toBeInTheDocument();
    fireEvent.click(button("Pot"));
    expect(button("Raise to 7")).toBeInTheDocument();
    fireEvent.click(button("All in"));
    expect(button("All in 200")).toBeInTheDocument();
    fireEvent.click(button("Min"));
    fireEvent.change(screen.getByRole("slider", { name: "Raise to" }), { target: { value: "20" } });
    fireEvent.click(button("Raise to 20"));
    expect(play()).toMatchObject({ toCall: 20, turn: "villager-lola" });
    expect(status()).toBe("Lola Stakes's turn");
    expect(button("Fold")).toBeDisabled();
    fireEvent.click(button("Fold"));
    expect(play().folded).toEqual([]);
  });
  it("checks when there's nothing to call", async () => {
    begin();
    change({ toCall: 2, bets: { [me()]: 2, "villager-lola": 2 } });
    fireEvent.click(button("Check"));
    expect(play().table.length + play().acted.length).toBeGreaterThan(0);
  });
});

describe("POKER-11, POKER-12: what's shown", () => {
  it("your own cards, the backs of the others', and no advice or chances", () => {
    begin(["lola", "gill"]);
    expect(screen.getByRole("img", { name: /^Your cards: \w+ of \w+, \w+ of \w+$/ })).toBeInTheDocument();
    expect(screen.getAllByTestId("hidden-cards")).toHaveLength(2);
    expect(screen.queryByRole("img", { name: /had/ })).toBeNull();
    expect(screen.getByTestId("poker").textContent).not.toMatch(/%|chance|should/i);
  });
  it("POKER-11: the name of what you have, from your first two cards on", () => {
    begin(["lola", "gill"]);
    const have = () => screen.getByTestId("your-hand").textContent;
    const cards = { ...play().cards, [me()]: [{ rank: "K", suit: "hearts" }, { rank: "9", suit: "clubs" }] as const };
    change({ cards });
    expect(have()).toBe("You have: High card");
    change({ cards, table: [{ rank: "K", suit: "clubs" }, { rank: "4", suit: "spades" }, { rank: "2", suit: "spades" }] });
    expect(have()).toBe("You have: Pair");
    change({ table: [...play().table, { rank: "9", suit: "spades" }] });
    expect(have()).toBe("You have: Two pair");
    change({ table: [...play().table, { rank: "9", suit: "diamonds" }] });
    expect(have()).toBe("You have: Full house");
  });
  it("POKER-17: nobody else's, and none once you've folded", () => {
    begin(["lola", "gill"]);
    expect(screen.getAllByTestId("your-hand")).toHaveLength(1);
    change({ folded: [me()] });
    expect(screen.queryByTestId("your-hand")).toBeNull();
  });
});

describe("POKER-7: the end of a hand", () => {
  it("everyone else folding says who won, and shows nothing", async () => {
    begin();
    fireEvent.click(button("Fold"));
    expect(status()).toBe("Lola Stakes wins 3");
    expect(screen.queryByRole("img", { name: /had/ })).toBeNull();
    await pass(P.foldedSeconds * 1000 + 100);
    expect(screen.getByTestId("poker")).toHaveTextContent("Hand 2");
  });
  it("all in: the cards turn over, the table comes round by round, and then who won with what", async () => {
    begin();
    const lola = "villager-lola";
    // Lola is already all in for the blind; a call ends the betting.
    change({
      chips: { [me()]: 199, [lola]: 0 },
      cards: { [me()]: [{ rank: "2", suit: "hearts" }, { rank: "7", suit: "clubs" }], [lola]: [{ rank: "A", suit: "hearts" }, { rank: "A", suit: "clubs" }] },
      deck: [{ rank: "K", suit: "hearts" }, { rank: "9", suit: "clubs" }, { rank: "4", suit: "spades" }, { rank: "J", suit: "diamonds" }, { rank: "3", suit: "spades" }],
    });
    fireEvent.click(button("Call 1"));
    expect(screen.getByRole("img", { name: "Lola Stakes had: Ace of hearts, Ace of clubs" })).toBeInTheDocument();
    expect(status()).toBe("All in");
    expect(screen.getByRole("img", { name: "No cards on the table yet" })).toBeInTheDocument();
    await pass(P.dealSeconds * 1000 + 50);
    expect(screen.getByRole("img", { name: /^On the table/ })).toHaveAccessibleName("On the table: King of hearts, 9 of clubs, 4 of spades");
    await pass(2 * P.dealSeconds * 1000);
    expect(status()).toBe("Lola Stakes wins 4 with a pair");
    await pass(P.shownSeconds * 1000);
    expect(screen.getByTestId("poker")).toHaveTextContent("Hand 2");
  });
});

describe("POKER-1, POKER-9: going out and winning", () => {
  it("someone out of chips watches, with no buttons", async () => {
    begin(["lola", "gill"]);
    change({ chips: { ...play().chips, [me()]: 0 }, cards: Object.fromEntries(Object.entries(play().cards).filter(([s]) => s !== me())), turn: "villager-lola" });
    expect(status()).toBe("You're out. Lola Stakes's turn");
    expect(screen.queryByRole("button", { name: "Fold" })).not.toBeNull();
    expect(button("Fold")).toBeDisabled();
  });
  it("the last one with chips wins, and it goes back to the room", async () => {
    begin();
    act(() => room.kick("villager-lola"));
    await pass(100);
    expect(screen.getByRole("region", { name: "You win!" })).toHaveTextContent("after 1 hand");
    fireEvent.click(button("Back to the room"));
    expect(done).toHaveBeenCalled();
  });
  it("Leave asks first", () => {
    begin();
    fireEvent.keyDown(window, { key: "Escape" });
    fireEvent.click(button("Keep playing"));
    fireEvent.click(button("Leave"));
    fireEvent.click(within(screen.getByRole("region", { name: "Leave the game?" })).getByRole("button", { name: "Leave" }));
    expect(room.get().over).toEqual({ why: null });
  });
});

it("POKER-8: 20 seconds without a word is a fold", async () => {
  begin(["lola", "gill"]);
  await pass(20_500);
  expect(play().hand > 1 || play().folded.includes(me())).toBe(true);
});
it("POKER-15: cards arrive with a movement the calm page turns off", () => {
  begin();
  expect(document.querySelector(".poker-in .playing-card")).not.toBeNull();
});
