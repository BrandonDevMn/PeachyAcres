import { existsSync } from "node:fs";
import { join } from "node:path";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../src/App";
import SolitaireScreen, { NOT_PAID, HEN_STAYS_MS, LEAST_STEP, SLOW_DEAL_MS, hintWords, overlap, stepsFor } from "../src/components/SolitaireScreen";
import { CARD_BACK, PRELOAD_IMAGES, SOLITAIRE_PICTURES } from "../src/icons";
import { randomBelow } from "../src/random";
import { type Game, type Move, type Table, deal, isAllUp, isWon, nextUp, play, rankOf, renameSavedGame, saveGame, savedGame, shuffled, suitOf, tableOf, taken } from "../src/solitaire";
import * as deals from "../src/solitaireDeal";
import { asMoves, findDeck, findWay, search, winnableDeck } from "../src/solitaireDeal";
import { setOn } from "../src/switches";
import { openPlace } from "./helpers/nav";

// Covers docs/ux/solitaire.md.

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));
vi.mock("../src/solitaireDeal", { spy: true });
vi.setConfig({ testTimeout: 30_000 }); // a deal looks for a way to win, slowly under coverage
beforeEach(() => window.localStorage.clear());

const SPADES = 0, HEARTS = 13, CLUBS = 26; // + rank, ace is 0
const table = (over: Partial<Table> = {}): Table => ({ stock: [], waste: [], piles: [0, 0, 0, 0], places: [null, null, null, null], columns: Array.from({ length: 7 }, () => ({ down: [], up: [] })), ...over });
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

describe("SOLI-8: the rules", () => {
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

  it("each ace takes the next free place; one taken off leaves its place free", () => {
    const go = (t: Table, column: number) => play(t, { from: { at: "column", column, count: 1 }, to: { at: "piles" } })!;
    let t = withColumns({ up: [HEARTS] }, { up: [SPADES] }, { up: [CLUBS] }, { up: [HEARTS + 1] }, { up: [CLUBS + 1] });
    t = go(go(go(t, 0), 1), 2);
    expect(t.places).toEqual([1, 0, 2, null]);
    expect(go(t, 3).places).toEqual([1, 0, 2, null]);
    const back = play(t, { from: { at: "pile", suit: 0 }, to: { at: "column", column: 3 } })!; // the ace of spades on the 2 of hearts
    expect(back.places).toEqual([1, null, 2, null]);
    expect(play(back, { from: { at: "column", column: 3, count: 1 }, to: { at: "piles" } })!.places).toEqual([1, 0, 2, null]);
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

describe("SOLI-10: the saved game", () => {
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

const STATS = { energy: { current: 0, max: 100 }, health: { current: 10, max: 10 } };
const says = () => screen.getByTestId("solitaire-says");
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const onItems = vi.fn();
const page = () => render(<SolitaireScreen farmer="Wren" onItems={onItems} />);
const WIN = "POST /api/v1/me/solitaire/wins";
const pays = () => Response.json({ goldWon: 5, items: [{ itemId: "gold", quantity: 12 }] });

/** Answers these and nothing else. */
function server(answers: Record<string, () => Response>) {
  const calls: string[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const key = `${init?.method ?? "GET"} ${url}`;
      calls.push(key);
      const answer = answers[key];
      if (!answer) throw new Error(`unexpected ${key}`);
      return answer();
    }),
  );
  return calls;
}

describe("SOLI-1, SOLI-6: a whole game on screen", () => {
  it("deal, play all 52 cards by tapping, win: the server hears only of the win", async () => {
    const calls = server({ [WIN]: pays });
    const r = page();
    await userEvent.click(button("Deal"));
    await screen.findByRole("list", { name: "Columns" }, { timeout: 10_000 });
    expect(screen.getAllByTestId("face-down")).toHaveLength(21);
    expect(button("Deck, 24 left")).toBeInTheDocument();
    r.unmount();

    // The same game with a deck that plays itself out.
    const { deck, moves } = easyGame();
    saveGame("Wren", { id: "easy", deck, moves: [] });
    const again = page();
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
    await waitFor(() => expect(says()).toHaveTextContent(/^You won! \+5 Peachies\.$/));
    expect(calls).toEqual([WIN]);
    expect(screen.queryByRole("button", { name: "Undo" })).not.toBeInTheDocument();
    // SOLI-7: one already won, here or before solitaire left the casino, still says so.
    again.unmount();
    page();
    expect(says()).toHaveTextContent(/^You won!$/);
    await userEvent.click(button("Play again"));
    expect(await screen.findByRole("button", { name: "Undo" }, { timeout: 10_000 })).toBeDisabled();
    expect(says()).toHaveTextContent(/^$/);
    expect(calls).toEqual([WIN]);
  });

  it("SOLI-7: an unfinished game from the casino goes on", () => {
    const game = easyGame();
    window.localStorage.setItem("peachy-solitaire:wren", JSON.stringify({ id: "from-the-server", deck: game.deck, moves: game.moves.slice(0, 2) }));
    page();
    expect(button("Ace of spades, on its pile")).toBeInTheDocument();
  });
});

describe("SOLI-17 to SOLI-19: what a win pays", () => {
  /** One card from the end; the last one goes up by itself (SOLI-14). */
  const almost = () => saveGame("Wren", { ...easyGame(), id: "almost", moves: easyGame().moves.slice(0, -1) });
  beforeEach(() => {
    onItems.mockClear();
    almost();
  });
  afterEach(() => window.localStorage.clear());

  it("SOLI-17, SOLI-19: names the game, once, and shows the new Bag", async () => {
    const calls = server({ [WIN]: pays });
    page();
    await waitFor(() => expect(says()).toHaveTextContent("You won! +5 Peachies."));
    expect(calls).toEqual([WIN]);
    expect(vi.mocked(fetch).mock.calls[0]![1]!.body).toBe('{"gameId":"almost"}');
    expect(onItems).toHaveBeenCalledExactlyOnceWith([{ itemId: "gold", quantity: 12 }]);
  });

  it("SOLI-18: with no connection it says so, and nothing is tried later", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("Load failed"); }));
    const first = page();
    await waitFor(() => expect(says()).toHaveTextContent(`You won! ${NOT_PAID.offline}`));
    expect(NOT_PAID.offline).toBe("No connection, so no Peachies this time.");
    first.unmount();
    const calls = server({ [WIN]: pays });
    page();
    expect(says()).toHaveTextContent(/^You won!$/);
    await act(() => new Promise((r) => setTimeout(r, 100)));
    expect(calls).toEqual([]);
    expect(onItems).not.toHaveBeenCalled();
  });

  it("SOLI-18: in Offline mode the server isn't even asked", async () => {
    const calls = server({ [WIN]: pays });
    setOn("offline", true);
    page();
    await waitFor(() => expect(says()).toHaveTextContent(`You won! ${NOT_PAID.offline}`));
    expect(calls).toEqual([]);
  });

  it("SOLI-18: a server that won't pay isn't called a lost connection", async () => {
    server({ [WIN]: () => Response.json({ error: { code: "game_over", message: "This game is over." } }, { status: 409 }) });
    page();
    await waitFor(() => expect(says()).toHaveTextContent("You won! The farm couldn't pay this one."));
  });
});

describe("SOLI-2 to SOLI-4: the table", () => {
  it("SOLI-3: strips are 28 points with room, then the face-down cards give way before a strip goes under 24", () => {
    expect(stepsFor(0, 1, 500, 72)).toEqual({ down: 10, up: 28 });
    expect(stepsFor(6, 13, 500, 72)).toEqual({ down: 10, up: 28 });
    const tight = stepsFor(6, 13, 430, 72);
    expect(tight.down).toBe(10);
    expect(tight.up).toBeGreaterThan(LEAST_STEP);
    expect(tight.up).toBeLessThan(28);
    expect(stepsFor(6, 13, 400, 72)).toEqual({ down: 4, up: 24 });
    expect(stepsFor(3, 5, Infinity, 72)).toEqual({ down: 10, up: 28 });
    for (const height of [58, 72, 84])
      for (let room = 240; room < 600; room += 7) {
        const { down, up } = stepsFor(6, 13, room, height);
        expect(6 * down + 12 * up + height).toBeLessThanOrEqual(room + 1e-9); // always fits
      }
  });

  it("SOLI-4: the lantern and the cat are behind the cards, and no tap meets them", () => {
    saveGame("Wren", { ...easyGame(), moves: [] });
    page();
    const painted = [...screen.getByTestId("felt").querySelectorAll(":scope > img")];
    expect(painted.map((i) => i.getAttribute("src"))).toEqual([SOLITAIRE_PICTURES.lantern, SOLITAIRE_PICTURES.cat]);
    for (const i of painted) {
      expect(i).toHaveClass("pointer-events-none");
      expect(i.compareDocumentPosition(screen.getByRole("list", { name: "Columns" })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }
  });

  it("every picture is there, and loads with the rest", () => {
    for (const file of Object.values(SOLITAIRE_PICTURES)) expect(existsSync(join(__dirname, "../public", file))).toBe(true);
    expect(PRELOAD_IMAGES).toEqual(expect.arrayContaining(Object.values(SOLITAIRE_PICTURES)));
  });
});

describe("SOLI-5, SOLI-9: tapping, undo and New game", () => {
  /** Column 1: the queen of hearts. Column 2: the king of spades, over the ace of clubs. Column 3: the jack of spades. */
  function handGame(): Game {
    const first = [HEARTS + 11, CLUBS, SPADES + 12, 1, 2, SPADES + 10];
    return { id: "hand", deck: [...first, ...Array.from({ length: 52 }, (_, i) => i).filter((c) => !first.includes(c))], moves: [] };
  }

  it("pick up, move, turn over, undo as far as it goes", async () => {
    const calls = server({});
    saveGame("Wren", handGame());
    const r = render(<SolitaireScreen farmer="Wren" onItems={onItems} />);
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
    render(<SolitaireScreen farmer="Wren" onItems={onItems} />);
    expect(button("Ace of clubs, on its pile")).toBeInTheDocument();
    for (let i = 0; i < 4; i++) await userEvent.click(button("Undo"));
    expect(button("Undo")).toBeDisabled();
    expect(tableOf(savedGame("Wren")!)).toEqual(deal(handGame().deck));
    expect(calls).toEqual([]);
  });

  it("a place that won't take it says so; the same card twice is put down; piles and the drawn card can be picked", async () => {
    saveGame("Wren", handGame());
    render(<SolitaireScreen farmer="Wren" onItems={onItems} />);
    await userEvent.click(button("Queen of hearts"));
    await userEvent.click(button("Empty pile 2"));
    expect(says()).toHaveTextContent("Those cards can't go there.");
    await userEvent.dblClick(button("Queen of hearts"));
    expect(button("Queen of hearts")).toHaveAttribute("aria-pressed", "false");
    await userEvent.click(button("Empty pile 2"));
    expect(says()).toHaveTextContent("");
    for (let i = 0; i < 24; i++) fireEvent.click(button(/^Deck, /));
    await userEvent.click(button(/, drawn$/));
    expect(button(/, drawn$/)).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(button("Turn the deck over"));
    expect(button("Deck, 24 left")).toBeInTheDocument();
  });

  it("SOLI-11: piles, the last three drawn cards, then the deck; only the top drawn card plays", async () => {
    saveGame("Wren", handGame());
    const { container } = render(<SolitaireScreen farmer="Wren" onItems={onItems} />);
    const row = container.querySelector('[data-testid="felt"] > div > div')!;
    expect([...row.children].map((c) => c.getAttribute("aria-label"))).toEqual(["Piles", "Drawn cards", "Deck, 24 left"]);
    expect(within(screen.getByRole("group", { name: "Piles" })).getAllByRole("button").map((b) => b.getAttribute("aria-label"))).toEqual(["Empty pile 1", "Empty pile 2", "Empty pile 3", "Empty pile 4"]);
    const drawn = within(screen.getByRole("group", { name: "Drawn cards" }));
    expect(drawn.queryAllByRole("button")).toHaveLength(0);
    for (const under of [0, 1, 2, 2, 2]) {
      fireEvent.click(button(/^Deck, /));
      expect(drawn.queryAllByRole("img")).toHaveLength(under);
      expect(drawn.getAllByRole("button")).toHaveLength(1);
    }
    expect(screen.getAllByTestId("face-down")[0]!.querySelector("img")).toHaveAttribute("src", CARD_BACK);
  });

  it("SOLI-5: New game asks first, but not when nothing has been moved", async () => {
    saveGame("Wren", { ...handGame(), moves: ["draw"] });
    page();
    expect(["Undo", "Hint", "New game"].map((b) => button(b).querySelector("img")!.getAttribute("src"))).toEqual([SOLITAIRE_PICTURES.undo, SOLITAIRE_PICTURES.hint, SOLITAIRE_PICTURES.newGame]);
    await userEvent.click(button("New game"));
    expect(screen.getByRole("dialog")).toHaveTextContent("Start a new game?This one ends.");
    await userEvent.click(button("Keep playing"));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(savedGame("Wren")!.id).toBe("hand");
    await userEvent.click(button("New game"));
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "New game" }));
    await waitFor(() => expect(savedGame("Wren")!.id).not.toBe("hand"), { timeout: 10_000 });
    const { id } = savedGame("Wren")!;
    await waitFor(() => expect(button("New game")).toBeEnabled());
    await userEvent.click(button("New game"));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await waitFor(() => expect(savedGame("Wren")!.id).not.toBe(id), { timeout: 10_000 });
  });

  it("SOLI-1, SOLI-2: its own tile, with no Back, no picture, and no energy needed; the page stays still", async () => {
    server({
      "GET /api/v1/me": () => Response.json({ signedIn: true }),
      "GET /api/v1/me/character": () => Response.json({ character: { userName: "Wren", iconId: "fox", stats: STATS } }),
      "GET /api/v1/me/farm": () => Response.json({ farm: { name: "Wren Farm", iconId: "cottage" } }),
      "GET /api/v1/health": () => Response.json({ ok: true, db: true }),
    });
    render(<App />);
    await screen.findByRole("heading", { name: "Todos" });
    await openPlace("Solitaire");
    expect(within(screen.getByRole("banner")).getByRole("heading", { name: "Solitaire" })).toBeInTheDocument();
    expect(within(screen.getByRole("banner")).queryByRole("button", { name: /^Back/ })).not.toBeInTheDocument();
    expect(screen.queryByTestId("location-banner")).not.toBeInTheDocument();
    expect(screen.getByTestId("launcher-picture")).toHaveAttribute("src", "/icons/menu-solitaire.png");
    expect(screen.getByRole("main").className).toContain("overflow-hidden");
    await userEvent.click(button("Deal"));
    expect(await screen.findByRole("list", { name: "Columns" }, { timeout: 10_000 })).toBeInTheDocument();
  });
});

describe("SOLI-9: dragging", () => {
  // jsdom lays nothing out, so the places get boxes here: seven columns 50 wide under a 72-tall top row.
  const box = (left: number, top: number, width: number, height: number) => ({ left, top, right: left + width, bottom: top + height, width, height, x: left, y: top, toJSON() {} }) as DOMRect;
  function layOut() {
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
      const drop = this.getAttribute("data-drop");
      if (drop === "piles") return box(0, 0, 200, 72);
      if (drop) return box(Number(drop) * 50, 80, 50, 400);
      return box(finger.x - 20, finger.y - 20, 50, 72); // the dragged card, under the finger
    });
  }
  const finger = { x: 0, y: 0 };
  const at = (x: number, y: number) => {
    Object.assign(finger, { x, y });
    return { clientX: x, clientY: y, pointerId: 1, isPrimary: true, button: 0 };
  };
  function dragTo(card: HTMLElement, x: number, y: number, end: "pointerUp" | "pointerCancel" = "pointerUp") {
    fireEvent.pointerDown(card, at(10, 100));
    fireEvent.pointerMove(card, at(14, 100)); // a wobble isn't a drag yet
    expect(card.style.transform).toBe("");
    fireEvent.pointerMove(card, at(x, y));
    expect(card.style.transform).toContain("translate");
    expect(screen.getByTestId("felt").style.getPropertyValue("--drag-x")).toBe(`${x - 10}px`);
    fireEvent[end](card, at(x, y));
    fireEvent.click(card); // the browser's click after a drag
  }
  const column = (n: number) => within(screen.getByRole("listitem", { name: new RegExp(`^Column ${n}`) })).queryAllByRole("button").map((b) => b.getAttribute("aria-label"));
  /** Column 1: the queen of hearts. Column 2: the king of spades over the ace of clubs. Column 3: the jack of spades. */
  function table3() {
    const first = [HEARTS + 11, CLUBS, SPADES + 12, 1, 2, SPADES + 10];
    saveGame("Wren", { id: "drag", deck: [...first, ...Array.from({ length: 52 }, (_, i) => i).filter((c) => !first.includes(c))], moves: [] });
    layOut();
    render(<SolitaireScreen farmer="Wren" onItems={onItems} />);
  }

  it("a card, then a run with it, goes where it's dropped; the end of a drag isn't a tap", () => {
    table3();
    dragTo(button("Jack of spades"), 25, 200);
    expect(column(1)).toEqual(["Queen of hearts", "Jack of spades"]);
    expect(screen.queryAllByRole("button", { pressed: true })).toHaveLength(0);
    fireEvent.pointerDown(button("Queen of hearts"), at(10, 100));
    fireEvent.pointerMove(button("Queen of hearts"), at(80, 200));
    expect(button("Jack of spades").style.transform).toContain("translate"); // the whole run follows
    fireEvent.pointerUp(button("Queen of hearts"), at(80, 200));
    expect(column(2)).toEqual(["King of spades", "Queen of hearts", "Jack of spades"]);
    dragTo(button("King of spades"), 25, 200);
    expect(column(1)).toEqual(["King of spades", "Queen of hearts", "Jack of spades"]);
    dragTo(button("Ace of clubs"), 150, 30);
    expect(button("Ace of clubs, on its pile")).toBeInTheDocument();
    expect(savedGame("Wren")!.moves).toHaveLength(4);
  });

  it("a wrong drop, or one the phone takes over, slides back and changes nothing", async () => {
    table3();
    for (const [x, y, end] of [[125, 200, "pointerUp"], [900, 900, "pointerUp"], [60, 200, "pointerCancel"]] as const) {
      const queen = button("Queen of hearts");
      dragTo(queen, x, y, end);
      expect(screen.getByTestId("felt").style.getPropertyValue("--drag-x")).toBe("0px");
      expect(queen.style.transition).toContain("180ms");
      await waitFor(() => expect(queen.style.transform).toBe(""));
    }
    expect(savedGame("Wren")!.moves).toEqual([]);
    fireEvent.click(button("Queen of hearts")); // and a tap still picks up
    expect(button("Queen of hearts")).toHaveAttribute("aria-pressed", "true");
  });

  it("SOLI-20: while a wrong drop slides back, a tap or another drag already counts", () => {
    table3();
    dragTo(button("Queen of hearts"), 900, 900);
    expect(button("Queen of hearts").style.transition).toContain("180ms"); // still on its way
    fireEvent.click(button("Deck, 24 left"));
    expect(button("Deck, 23 left")).toBeInTheDocument();
    dragTo(button("Queen of hearts"), 900, 900);
    dragTo(button("Jack of spades"), 25, 200);
    expect(column(1)).toEqual(["Queen of hearts", "Jack of spades"]);
    dragTo(button("Jack of spades"), 900, 900);
    fireEvent.click(button("Undo"));
    expect(column(1)).toEqual(["Queen of hearts"]);
  });

  it("the drawn card drags too; a second finger is ignored", async () => {
    table3();
    fireEvent.click(button(/^Deck, /));
    const drawn = button(/, drawn$/);
    fireEvent.pointerDown(drawn, { ...at(10, 100), isPrimary: false });
    fireEvent.pointerMove(drawn, at(90, 200));
    fireEvent.pointerUp(drawn, at(90, 200));
    expect(drawn.style.transform).toBe("");
    dragTo(drawn, 900, 900);
    await waitFor(() => expect(drawn.style.transform).toBe(""));
    fireEvent.pointerDown(drawn, at(10, 100));
    fireEvent.pointerMove(drawn, { ...at(90, 200), pointerId: 2 });
    fireEvent.pointerUp(drawn, { ...at(90, 200), pointerId: 2 });
    fireEvent.pointerCancel(drawn, { ...at(90, 200), pointerId: 2 });
    expect(drawn.style.transform).toBe("");
  });

  it("overlap measures how much of two boxes is shared", () => {
    expect(overlap(box(0, 0, 50, 70), box(25, 35, 50, 70))).toBe(25 * 35);
    expect(overlap(box(0, 0, 50, 70), box(60, 0, 50, 70))).toBe(0);
  });
});

describe("SOLI-12: every game dealt can be won", () => {
  const seed = (n: number) => (below: number) => Math.floor(((n = (n * 1103515245 + 12345) % 2147483648) / 2147483648) * below);
  const run = <T,>(g: Generator<void, T>): T => {
    for (;;) {
      const r = g.next();
      if (r.done) return r.value;
    }
  };

  it("20 deals, each with a way to win that the real rules allow, and none alike", () => {
    const decks = Array.from({ length: 20 }, (_, i) => run(winnableDeck(seed(i + 1))));
    for (const deck of decks) {
      expect(new Set(deck).size).toBe(52);
      const moves = asMoves(deck, run(search(deck))!)!;
      expect(isWon(tableOf({ deck, moves })!)).toBe(true);
    }
    expect(new Set(decks.map((d) => d.join())).size).toBe(20);
  }, 60_000);

  it("a shuffle that can't be won is thrown away", () => {
    // Every ace is face down under cards that can't move: red and black sixes to kings of nothing that fits.
    const lost = [HEARTS + 12, 0, SPADES + 12, 13, 26, CLUBS + 12, 39, 1, 14, 38];
    const deck = [...lost, ...Array.from({ length: 52 }, (_, i) => i).filter((c) => !lost.includes(c))];
    const answer = run(search(deck));
    if (answer) expect(asMoves(deck, answer)).not.toBeNull(); // if the search says yes, it must be true
    expect(run(search(shuffled(seed(3)), 1))).toBeNull(); // out of positions: given up on
    const never = shuffled(seed(1));
    expect(asMoves(never, [{ from: 0, count: 1, card: never[0]!, to: 0 }])).toBeNull(); // an answer the rules refuse
    expect(asMoves(never, [{ from: -1, count: 1, card: never[0]!, to: -1 }])).toBeNull(); // a card that isn't in the deck
    expect(asMoves(never, [])).toBeNull(); // not won yet
  });

  it("leaving while it looks stops it", async () => {
    expect(await findDeck(randomBelow, () => true)).toBeNull();
    const r = render(<SolitaireScreen farmer="Wren" onItems={onItems} />);
    fireEvent.click(button(/^Deal/));
    r.unmount();
    await act(() => new Promise((done) => setTimeout(done, 60)));
    expect(savedGame("Wren")).toBeNull();
  });
});

describe("SOLI-13: the hen", () => {
  it("shows while a deal is slow, stays long enough to be seen, then goes", async () => {
    // A phone so slow that looking takes a while: every pause of the search waits.
    const slowly = vi.spyOn(deals, "findDeck").mockImplementation(async () => {
      await new Promise((r) => setTimeout(r, SLOW_DEAL_MS + 100));
      return easyGame().deck;
    });
    page();
    fireEvent.click(button("Deal"));
    expect(screen.queryByTestId("dealing")).not.toBeInTheDocument();
    const hen = await screen.findByTestId("dealing", undefined, { timeout: SLOW_DEAL_MS + 2000 });
    const shown = performance.now();
    expect(within(hen).getByRole("status")).toHaveTextContent("Finding you a game that can be won…");
    expect([...hen.querySelectorAll("img")].map((i) => i.getAttribute("src"))).toEqual(["/icons/anim-hen-2.png", "/icons/anim-hen-1.png"]);
    await screen.findByRole("list", { name: "Columns" }, { timeout: 3000 });
    expect(performance.now() - shown).toBeGreaterThan(HEN_STAYS_MS - 100);
    expect(screen.queryByTestId("dealing")).not.toBeInTheDocument();
    slowly.mockRestore();
  });

  it("a quick deal doesn't show her", async () => {
    page();
    const before = performance.now();
    let seen = false;
    fireEvent.click(button("Deal"));
    while (!screen.queryByRole("list", { name: "Columns" })) {
      seen ||= !!screen.queryByTestId("dealing");
      await act(() => new Promise((r) => setTimeout(r, 5)));
    }
    if (performance.now() - before < SLOW_DEAL_MS) expect(seen).toBe(false);
    expect(screen.queryByTestId("dealing")).not.toBeInTheDocument();
  });
});

describe("SOLI-14: every card face up is a win", () => {
  /** Plays a won game on until the table is all face up. */
  const untilAllUp = (game: Game): Game => {
    for (let n = 1; ; n++) {
      const part = { ...game, moves: game.moves.slice(0, n) };
      if (isAllUp(tableOf(part)!)) return part;
    }
  };

  it("not while a card is face down, nor once it's won", () => {
    expect(isAllUp(deal(easyGame().deck))).toBe(false);
    expect(isAllUp(withColumns({ down: [3], up: [4] }))).toBe(false);
    expect(isAllUp({ ...withColumns({ up: [4] }), stock: [7] })).toBe(true); // cards left in the deck don't matter
    expect(isAllUp(tableOf(easyGame())!)).toBe(false);
  });

  it("always goes up to a win, cards in the deck and long runs too (60 games)", () => {
    let withDeck = 0;
    for (let g = 0; g < 60; g++) {
      const found = winnableDeck(randomBelow);
      let r = found.next();
      while (!r.done) r = found.next();
      const looking = search(r.value);
      let a = looking.next();
      while (!a.done) a = looking.next();
      let t: Table = tableOf(untilAllUp({ id: "x", deck: r.value, moves: asMoves(r.value, a.value!)! }))!;
      if (t.stock.length + t.waste.length) withDeck++;
      for (let steps = 0; isAllUp(t); steps++) {
        expect(steps).toBeLessThan(52);
        const moves = nextUp(t);
        expect(moves.length).toBeGreaterThan(0);
        for (const m of moves) t = play(t, m)!;
      }
      expect(isWon(t)).toBe(true);
    }
    expect(withDeck).toBeGreaterThan(0);
    expect(nextUp(withColumns({ up: [SPADES + 4] }))).toEqual([]); // nothing to put up: no endless loop
  });

  it.each([false, true])("on screen it finishes by itself, with no taps (Reduce Motion %s)", async (calm) => {
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: calm && q.includes("reduce"), media: q, addEventListener() {}, removeEventListener() {} }));
    server({ [WIN]: pays });
    saveGame("Wren", untilAllUp(easyGame()));
    render(<SolitaireScreen farmer="Wren" onItems={onItems} />);
    expect(says()).toHaveTextContent("Every card is face up. You've won!");
    for (const name of ["Undo", "Hint", "New game"]) expect(button(name)).toBeDisabled();
    await waitFor(() => expect(says()).toHaveTextContent(/^You won! \+5 Peachies\.$/), { timeout: 10_000 });
  });
});

describe("SOLI-15: hints", () => {
  it("following every hint wins, from the start and after wandering off", async () => {
    const deck = (await findDeck(randomBelow, () => false))!;
    const way = (await findWay(deal(deck), () => false))!;
    expect(isWon(way.reduce<Table>((t, m) => play(t, m)!, deal(deck)))).toBe(true);
    expect(await findWay(deal(deck), () => true)).toBeNull(); // stopped
  });

  it("shows the move in blue and in words, moves nothing, and goes on from there", async () => {
    const calls = server({});
    const game = easyGame();
    saveGame("Wren", { ...game, moves: [] });
    const { container } = render(<SolitaireScreen farmer="Wren" onItems={onItems} />);
    const blue = () => container.querySelectorAll(".ring-sky-400").length;
    expect(blue()).toBe(0);
    await userEvent.click(button("Hint"));
    await waitFor(() => expect(says()).toHaveTextContent("Turn a card from the deck."));
    expect(button("Deck, 24 left").className).toContain("ring-sky-400");
    expect(savedGame("Wren")!.moves).toEqual([]);
    await userEvent.click(button("Deck, 24 left"));
    expect(blue()).toBe(0); // done with
    await userEvent.click(button("Hint"));
    await waitFor(() => expect(says()).toHaveTextContent("Move the Ace of spades to its pile."));
    expect(blue()).toBe(2); // the card and the piles
    await userEvent.dblClick(button(/, drawn$/));
    await userEvent.click(button("Undo"));
    await userEvent.click(button("Hint"));
    await waitFor(() => expect(says()).toHaveTextContent("Move the Ace of spades to its pile."));
    expect(calls).toEqual([]);
  });

  it("says when it finds no way to win", async () => {
    // About one shuffle in five has no way the search finds.
    const lost = async () => {
      for (;;) {
        const deck = shuffled(randomBelow);
        if (!(await findWay(deal(deck), () => false))) return deck;
      }
    };
    const deck = await lost();
    saveGame("Wren", { id: "stuck", deck, moves: [] });
    render(<SolitaireScreen farmer="Wren" onItems={onItems} />);
    await userEvent.click(button("Hint"));
    await waitFor(() => expect(says()).toHaveTextContent("I can't find a way to win from here."), { timeout: 20_000 });
    expect(button("Hint")).toBeEnabled();
  });

  it("each kind of move in words", () => {
    const t = { ...withColumns({ up: [SPADES + 7] }, { up: [HEARTS + 6] }, { up: [] }), waste: [CLUBS + 12] };
    expect(hintWords(t, "draw")).toBe("Turn the deck over.");
    expect(hintWords(t, { from: { at: "column", column: 1, count: 1 }, to: { at: "column", column: 0 } })).toBe("Move the 7 of hearts onto the 8 of spades.");
    expect(hintWords(t, { from: { at: "waste" }, to: { at: "column", column: 2 } })).toBe("Move the King of clubs to the empty column.");
  });
});
