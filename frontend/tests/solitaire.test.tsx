import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "../src/App";
import { LOLA } from "../src/casino";
import SolitaireScreen from "../src/components/SolitaireScreen";
import { TOWN_BANNERS } from "../src/icons";
import { randomBelow } from "../src/random";
import { type Game, type Move, type Table, deal, isWon, play, rankOf, renameSavedGame, saveGame, savedGame, shuffled, suitOf, tableOf, taken } from "../src/solitaire";
import { openPlace } from "./helpers/nav";

// Covers docs/design/casino.md, "Solitaire" (the app; the server's side is in backend casino.test.ts).

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));
beforeEach(() => window.localStorage.clear());

const SPADES = 0, HEARTS = 13, CLUBS = 26; // + rank, ace is 0
const table = (over: Partial<Table> = {}): Table => ({ stock: [], waste: [], piles: [0, 0, 0, 0], columns: Array.from({ length: 7 }, () => ({ down: [], up: [] })), ...over });
const withColumns = (...cols: { down?: number[]; up: number[] }[]) => table({ columns: Array.from({ length: 7 }, (_, i) => ({ down: cols[i]?.down ?? [], up: cols[i]?.up ?? [] })) });

/** A deck that plays itself out: the deck gives aces to 6s in order, then the columns 7s to kings. */
function easyGame(): Game {
  const order = Array.from({ length: 52 }, (_, i) => (i % 4) * 13 + Math.floor(i / 4));
  const cols = order.slice(24);
  const columns = Array.from({ length: 7 }, (_, i) => cols.splice(0, i + 1).reverse());
  const moves: Move[] = [];
  for (let i = 0; i < 24; i++) moves.push("draw", { from: { at: "waste" }, to: { at: "piles" } });
  for (let c = 0; c < 7; c++) for (let i = 0; i <= c; i++) moves.push({ from: { at: "column", column: c, count: 1 }, to: { at: "piles" } });
  return { id: "g1", deck: [...columns.flat(), ...order.slice(0, 24).reverse()], moves };
}

describe("CASINO-10: the rules", () => {
  it("deals 1 to 7 cards with the last face up, and 24 in the deck", () => {
    const deck = shuffled(randomBelow);
    expect([...deck].sort((a, b) => a - b)).toEqual(Array.from({ length: 52 }, (_, i) => i));
    const t = deal(deck);
    expect(t.columns.map((c) => c.down.length)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(t.columns.every((c) => c.up.length === 1)).toBe(true);
    expect(t.stock).toHaveLength(24);
  });

  it("the shuffle is fair: every card is as likely to come first", () => {
    const counts = new Array<number>(52).fill(0);
    for (let i = 0; i < 10_400; i++) counts[shuffled((n) => Math.floor(Math.random() * n))[0]!]!++;
    expect(Math.min(...counts)).toBeGreaterThan(120); // 200 each on average
    expect(Math.max(...counts)).toBeLessThan(290);
  });

  it("the deck turns one card at a time, and over again in the same order, without limit", () => {
    let t = table({ stock: [3, 2, 1] });
    for (let round = 0; round < 4; round++) {
      for (const card of [1, 2, 3]) {
        t = play(t, "draw")!;
        expect(t.waste.at(-1)).toBe(card);
      }
      t = play(t, "draw")!;
      expect(t).toMatchObject({ stock: [3, 2, 1], waste: [] });
    }
    expect(play(table(), "draw")).toBeNull();
  });

  it("columns build down in alternating colours; a run moves together; the card under turns over", () => {
    const t = withColumns({ up: [SPADES + 8] }, { down: [5], up: [HEARTS + 7, CLUBS + 6] }, { up: [CLUBS + 8] }, { up: [HEARTS + 8] });
    const run = { at: "column", column: 1, count: 2 } as const;
    const moved = play(t, { from: run, to: { at: "column", column: 0 } })!;
    expect(moved.columns[0]!.up).toEqual([SPADES + 8, HEARTS + 7, CLUBS + 6]);
    expect(moved.columns[1]).toEqual({ down: [], up: [5] });
    expect(play(t, { from: run, to: { at: "column", column: 3 } })).toBeNull(); // red on red, wrong run
    expect(play(t, { from: { at: "column", column: 1, count: 1 }, to: { at: "column", column: 0 } })).toBeNull(); // 7 on 9
    expect(play(t, { from: run, to: { at: "column", column: 1 } })).toBeNull();
    expect(play(t, { from: run, to: { at: "column", column: 9 } })).toBeNull();
    expect(taken(t, { at: "column", column: 1, count: 3 })).toBeNull(); // the third is face down
  });

  it("only a king fills an empty column", () => {
    const t = { ...withColumns({ up: [] }, { up: [HEARTS + 12, SPADES + 11] }, { up: [HEARTS + 11] }), waste: [CLUBS + 12] };
    expect(play(t, { from: { at: "column", column: 1, count: 2 }, to: { at: "column", column: 0 } })!.columns[0]!.up).toHaveLength(2);
    expect(play(t, { from: { at: "waste" }, to: { at: "column", column: 0 } })).toMatchObject({ waste: [] });
    expect(play(t, { from: { at: "column", column: 2, count: 1 }, to: { at: "column", column: 0 } })).toBeNull();
  });

  it("piles go up by suit from the ace, one card at a time, and the top can come back down", () => {
    const t = { ...withColumns({ up: [HEARTS + 1] }, { up: [SPADES + 2] }, { up: [HEARTS + 5, SPADES + 4] }), waste: [HEARTS] };
    const to = { at: "piles" } as const;
    expect(play(t, { from: { at: "column", column: 0, count: 1 }, to })).toBeNull();
    const one = play(t, { from: { at: "waste" }, to })!;
    const two = play(one, { from: { at: "column", column: 0, count: 1 }, to })!;
    expect(two.piles).toEqual([0, 2, 0, 0]);
    expect(play(two, { from: { at: "column", column: 2, count: 2 }, to })).toBeNull();
    const back = play(two, { from: { at: "pile", suit: 1 }, to: { at: "column", column: 1 } })!;
    expect(back.piles).toEqual([0, 1, 0, 0]);
    expect(back.columns[1]!.up).toEqual([SPADES + 2, HEARTS + 1]);
    expect(play(two, { from: { at: "pile", suit: 1 }, to })).toBeNull();
    expect(play(two, { from: { at: "pile", suit: 0 }, to: { at: "column", column: 1 } })).toBeNull();
    expect(play(two, { from: { at: "waste" }, to })).toBeNull();
  });

  it("random play never loses, doubles or misorders a card", () => {
    const seed = (n: number) => () => (n = (n * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let g = 0; g < 15; g++) {
      const random = seed(g + 1);
      let t = deal(shuffled((n) => Math.floor(random() * n)));
      for (let step = 0; step < 250; step++) {
        const froms: Extract<Move, object>["from"][] = [{ at: "waste" }, ...[0, 1, 2, 3].map((suit) => ({ at: "pile" as const, suit })), ...t.columns.flatMap((c, column) => c.up.map((_, i) => ({ at: "column" as const, column, count: i + 1 })))];
        const tos: Extract<Move, object>["to"][] = [{ at: "piles" }, ...t.columns.map((_, column) => ({ at: "column" as const, column }))];
        const next = (["draw", ...froms.flatMap((from) => tos.map((to) => ({ from, to })))] as Move[]).map((m) => play(t, m)).filter((x) => x !== null);
        if (!next.length) break;
        t = next[Math.floor(random() * next.length)]!;
        const all = [...t.stock, ...t.waste, ...t.columns.flatMap((c) => [...c.down, ...c.up]), ...t.piles.flatMap((n, s) => Array.from({ length: n }, (_, i) => s * 13 + i))];
        expect(all).toHaveLength(52);
        expect(new Set(all).size).toBe(52);
        for (const c of t.columns) {
          expect(c.down.length === 0 || c.up.length > 0).toBe(true);
          c.up.slice(1).forEach((card, i) => {
            expect(rankOf(card)).toBe(rankOf(c.up[i]!) - 1);
            expect(suitOf(card) % 2).not.toBe(suitOf(c.up[i]!) % 2);
          });
        }
      }
    }
  });

  it("all four piles full wins", () => {
    const game = easyGame();
    expect(isWon(tableOf(game)!)).toBe(true);
    expect(isWon(tableOf({ ...game, moves: game.moves.slice(0, -1) })!)).toBe(false);
  });
});

describe("CASINO-12: the saved game", () => {
  it("each farmer's apart; a new name keeps it; a damaged one is ignored", () => {
    const game = easyGame();
    saveGame("Wren", game);
    expect(savedGame("wren")).toEqual(game);
    expect(savedGame("Robin")).toBeNull();
    renameSavedGame("Wren", "Robin");
    expect([savedGame("Wren"), savedGame("Robin")]).toEqual([null, game]);
    renameSavedGame("Robin", "ROBIN");
    renameSavedGame("Nobody", "Robin");
    expect(savedGame("Robin")).toEqual(game);
    for (const bad of [{ ...game, deck: [1, 2] }, { ...game, moves: [game.moves[1]] }, { id: "x" }, { ...game, moves: [{}] }]) {
      saveGame("Robin", bad as Game);
      expect(savedGame("Robin")).toBeNull();
    }
  });
});

const STATS = { energy: { current: 90, max: 100 }, health: { current: 10, max: 10 } };
const props = (energy = 90) => ({ farmer: "Wren", stats: { ...STATS, energy: { current: energy, max: 100 } }, onItems: vi.fn(), onStats: vi.fn(), onToast: vi.fn(), onOffline: vi.fn() });
const says = () => screen.getByTestId("solitaire-says");
const button = (name: string | RegExp) => screen.getByRole("button", { name });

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
const START = "POST /api/v1/me/casino/solitaire";
const WIN = "POST /api/v1/me/casino/solitaire/wins";
let games = 0;
const started = () => Response.json({ gameId: `new-${++games}`, stats: STATS }, { status: 201 });

describe("CASINO-9, CASINO-13: a whole game on screen", () => {
  it("deal, play all 52 cards by tapping, win 10 Gold: two calls in all", async () => {
    const calls = server({ [START]: started, [WIN]: () => Response.json({ goldWon: 10, items: [{ itemId: "gold", quantity: 12 }] }) });
    const p = props();
    const r = render(<SolitaireScreen {...p} />);
    expect(screen.getByText(/win 10 Gold/)).toBeInTheDocument();
    await userEvent.click(button(/^Deal/));
    await screen.findByRole("list", { name: "Columns" });
    expect(p.onStats).toHaveBeenCalledWith(STATS);
    expect(screen.getAllByTestId("face-down")).toHaveLength(21);
    expect(button("Deck, 24 left")).toBeInTheDocument();
    const { id } = savedGame("Wren")!;
    r.unmount();

    // The same game with a deck that can be won.
    const { deck, moves } = easyGame();
    saveGame("Wren", { id, deck, moves: [] });
    render(<SolitaireScreen {...p} />);
    for (const m of moves) {
      if (m === "draw") fireEvent.click(button(/^Deck, /));
      else {
        const [card] = taken(tableOf(savedGame("Wren")!)!, m.from)!;
        const all = within(screen.getByRole("list", { name: "Columns" })).queryAllByRole("button");
        const target = m.from.at === "waste" ? button(/, drawn$/) : all.find((b) => b.getAttribute("aria-label") === `${["Ace", 2, 3, 4, 5, 6, 7, 8, 9, 10, "Jack", "Queen", "King"][rankOf(card!)]} of ${["spades", "hearts", "clubs", "diamonds"][suitOf(card!)]}`)!;
        fireEvent.click(target);
        fireEvent.click(target);
      }
    }
    await waitFor(() => expect(says()).toHaveTextContent("You won 10 Gold."));
    expect(calls).toEqual([START, `${WIN} {"gameId":"${id}"}`]);
    expect(p.onItems).toHaveBeenCalledWith([{ itemId: "gold", quantity: 12 }]);
    expect(p.onToast).toHaveBeenCalledTimes(1);
    expect(savedGame("Wren")).toBeNull();
    expect(screen.queryByRole("button", { name: "Undo" })).not.toBeInTheDocument();
    await userEvent.click(button(/^Play again/));
    expect(await screen.findByRole("button", { name: "Undo" })).toBeDisabled();
  });

  it("a claim that didn't get through is made again; one already paid just shows the Bag", async () => {
    saveGame("Wren", easyGame());
    server({ [WIN]: () => new Response("", { status: 500 }) });
    const p = props();
    const r = render(<SolitaireScreen {...p} />);
    await waitFor(() => expect(p.onOffline).toHaveBeenCalled());
    expect(savedGame("Wren")).not.toBeNull();
    r.unmount();
    server({ [WIN]: () => Response.json({ error: { code: "game_over", message: "x" } }, { status: 409 }), "GET /api/v1/me/inventory": () => Response.json({ items: [{ itemId: "gold", quantity: 10 }] }) });
    render(<SolitaireScreen {...p} />);
    await waitFor(() => expect(says()).toHaveTextContent("This game was already finished."));
    expect(p.onItems).toHaveBeenCalledWith([{ itemId: "gold", quantity: 10 }]);
    expect(p.onToast).not.toHaveBeenCalled();
    expect(savedGame("Wren")).toBeNull();
  });

  it("too tired: greyed out with Lola's line; a refusal says it too; a failure goes offline", async () => {
    const r = render(<SolitaireScreen {...props(4)} />);
    expect(button(/^Deal/)).toBeDisabled();
    expect(says()).toHaveTextContent(LOLA.tired);
    r.unmount();
    server({ [START]: () => Response.json({ error: { code: "too_tired", message: "x" } }, { status: 409 }) });
    const r2 = render(<SolitaireScreen {...props()} />);
    await userEvent.click(button(/^Deal/));
    await waitFor(() => expect(says()).toHaveTextContent(LOLA.tired));
    r2.unmount();
    server({ [START]: () => new Response("", { status: 500 }) });
    const p = props();
    render(<SolitaireScreen {...p} />);
    await userEvent.click(button(/^Deal/));
    await waitFor(() => expect(p.onOffline).toHaveBeenCalled());
  });
});

describe("CASINO-11, CASINO-14: tapping, undo and New game", () => {
  /** Column 1: the queen of hearts. Column 2: the king of spades, over the ace of clubs. Column 3: the jack of spades. */
  function handGame(): Game {
    const first = [HEARTS + 11, CLUBS, SPADES + 12, 1, 2, SPADES + 10];
    return { id: "hand", deck: [...first, ...Array.from({ length: 52 }, (_, i) => i).filter((c) => !first.includes(c))], moves: [] };
  }

  it("pick up, move, turn over, undo as far as it goes", async () => {
    const calls = server({});
    saveGame("Wren", handGame());
    const r = render(<SolitaireScreen {...props()} />);
    await userEvent.click(button("Queen of hearts"));
    expect(button("Queen of hearts")).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(button("Jack of spades")); // a queen can't go on a jack: nothing moves, the jack is picked up
    expect(button("Jack of spades")).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(button("Queen of hearts"));
    expect(within(screen.getByRole("listitem", { name: "Column 1" })).getAllByRole("button").map((b) => b.getAttribute("aria-label"))).toEqual(["Queen of hearts", "Jack of spades"]);
    // Both go onto the king together.
    await userEvent.click(button("Queen of hearts"));
    expect(button("Jack of spades")).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(button("King of spades"));
    expect(button("Empty column 1")).toBeInTheDocument();
    // The run from the king to the empty column uncovers the ace, which goes up with two taps.
    await userEvent.click(button("King of spades"));
    await userEvent.click(button("Empty column 1"));
    await userEvent.dblClick(button("Ace of clubs"));
    expect(button("Ace of clubs, on its pile")).toBeInTheDocument();
    // It's all still there after leaving the page.
    r.unmount();
    render(<SolitaireScreen {...props()} />);
    expect(button("Ace of clubs, on its pile")).toBeInTheDocument();
    for (let i = 0; i < 4; i++) await userEvent.click(button("Undo"));
    expect(button("Undo")).toBeDisabled();
    expect(tableOf(savedGame("Wren")!)).toEqual(deal(handGame().deck));
    expect(calls).toEqual([]);
  });

  it("a place that won't take it says so; the same card twice is put down; piles and the drawn card can be picked", async () => {
    saveGame("Wren", handGame());
    render(<SolitaireScreen {...props()} />);
    await userEvent.click(button("Queen of hearts"));
    await userEvent.click(button("Empty hearts pile"));
    expect(says()).toHaveTextContent("Those cards can't go there.");
    await userEvent.dblClick(button("Queen of hearts"));
    expect(button("Queen of hearts")).toHaveAttribute("aria-pressed", "false");
    await userEvent.click(button("Empty hearts pile"));
    expect(says()).toHaveTextContent("");
    for (let i = 0; i < 24; i++) fireEvent.click(button(/^Deck, /));
    await userEvent.click(button(/, drawn$/));
    expect(button(/, drawn$/)).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(button("Turn the deck over"));
    expect(button("Deck, 24 left")).toBeInTheDocument();
  });

  it("New game asks first, then costs energy and deals again", async () => {
    server({ [START]: started });
    saveGame("Wren", handGame());
    const p = props();
    render(<SolitaireScreen {...p} />);
    await userEvent.click(button("New game"));
    expect(screen.getByRole("dialog")).toHaveTextContent("a new game costs 5 energy");
    await userEvent.click(button("Keep playing"));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(savedGame("Wren")!.id).toBe("hand");
    await userEvent.click(button("New game"));
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "New game" }));
    await waitFor(() => expect(savedGame("Wren")!.id).toMatch(/^new-/));
    expect(p.onStats).toHaveBeenCalledWith(STATS);
  });

  it("opens from Lola's page, with her banner and Back", async () => {
    server({
      "GET /api/v1/me": () => Response.json({ signedIn: true }),
      "GET /api/v1/me/character": () => Response.json({ character: { userName: "Wren", iconId: "fox", stats: STATS } }),
      "GET /api/v1/me/farm": () => Response.json({ farm: { name: "Wren Farm", iconId: "cottage" } }),
      "GET /api/v1/health": () => Response.json({ ok: true, db: true }),
    });
    render(<App />);
    await screen.findByRole("heading", { name: "Welcome" });
    await openPlace("The Lucky Peach, Casino");
    await userEvent.click(button(/Solitaire/));
    expect(within(screen.getByRole("banner")).getByRole("heading", { name: "Solitaire" })).toBeInTheDocument();
    expect(screen.getByTestId("location-banner").querySelector("img")?.getAttribute("src")).toBe(TOWN_BANNERS.lola);
    await userEvent.click(within(screen.getByRole("banner")).getByRole("button", { name: "Back to The Lucky Peach" }));
    expect(screen.getByRole("list", { name: "Games" })).toBeInTheDocument();
    await act(() => Promise.resolve());
  });
});
