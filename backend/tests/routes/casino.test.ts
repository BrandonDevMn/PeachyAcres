import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { hashToken } from "../../src/auth/session";
import { createApp } from "../../src/index";
import { NOW, call, picks, signedInFarm } from "../helpers/session";

// Covers docs/design/casino.md (server side). Dice are raw: a d100 of N is
// N - 1. With every die 0 the shuffle leaves the deck in a known order (see `ZERO_DECK`).

let players = 0;
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- answers are checked field by field
const json = async (res: Response) => (await res.json()) as Record<string, any>;
const SPIN = "/api/v1/me/casino/spins";
const DEAL = "/api/v1/me/casino/blackjack";
const MOVE = "/api/v1/me/casino/blackjack/moves";

async function gambler({ gold = 10, energy = 1000 } = {}) {
  const cookie = await signedInFarm();
  const farmId = (await env.DB.prepare("select farm_id from sessions where token_hash = ?").bind(await hashToken(cookie.split("=")[1]!)).first<{ farm_id: string }>())!.farm_id;
  await env.DB.prepare(
    "insert into characters (farm_id, user_name, user_name_key, icon_id, created_at, energy, energy_max, day_count, energy_x10) values (?, ?, ?, 'fox', ?, ?, 1000, 0, 1)",
  )
    .bind(farmId, `Gambler ${++players}`, `gambler ${players}`, NOW, energy)
    .run();
  if (gold) await env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?, 'gold', ?)").bind(farmId, gold).run();
  return { cookie, farmId };
}

const wallet = async (farmId: string) => {
  const gold = await env.DB.prepare("select quantity from inventory where farm_id = ? and item_id = 'gold'").bind(farmId).first<{ quantity: number }>();
  const ch = await env.DB.prepare("select energy from characters where farm_id = ?").bind(farmId).first<{ energy: number }>();
  return { gold: gold?.quantity ?? 0, energy: ch!.energy };
};

describe("CASINO-1, CASINO-2, CASINO-3: slots", () => {
  it("a win: three of a kind, 3 Peachies back (net +1), 5 energy", async () => {
    const app = createApp(() => NOW, picks(50, 1));
    const { cookie, farmId } = await gambler();
    const res = await call(app, "POST", SPIN, cookie);
    expect(res.status).toBe(201);
    const body = await json(res);
    expect(body).toMatchObject({ reels: ["peach", "peach", "peach"], win: true, goldWon: 3 });
    expect(body.stats.energy.current).toBe(950);
    expect(body.items).toContainEqual({ itemId: "gold", quantity: 11 });
    expect(await wallet(farmId)).toEqual({ gold: 11, energy: 950 });
  });

  it("a loss takes 2 Peachies; the last 2 Peachies leave no empty row", async () => {
    const app = createApp(() => NOW, picks(49, 0, 1, 2));
    const { cookie, farmId } = await gambler({ gold: 2 });
    const body = await json(await call(app, "POST", SPIN, cookie));
    expect(body).toMatchObject({ win: false, goldWon: 0, reels: ["strawberry", "peach", "pumpkin"] });
    expect(await wallet(farmId)).toEqual({ gold: 0, energy: 950 });
    expect(await env.DB.prepare("select count(*) as n from inventory where farm_id = ? and item_id = 'gold'").bind(farmId).first<{ n: number }>()).toEqual({ n: 0 });
  });

  it("refused without 2 Peachies or 5 energy, and nothing is taken", async () => {
    const app = createApp(() => NOW, picks(50, 1));
    const broke = await gambler({ gold: 1 });
    expect(await json(await call(app, "POST", SPIN, broke.cookie))).toEqual({ error: { code: "no_gold", message: "You need 2 Peachies to play." } });
    expect(await wallet(broke.farmId)).toEqual({ gold: 1, energy: 1000 });
    const tired = await gambler({ energy: 40 });
    expect(await json(await call(app, "POST", SPIN, tired.cookie))).toEqual({ error: { code: "too_tired", message: "You need 50 energy to play." } });
    expect(await wallet(tired.farmId)).toEqual({ gold: 10, energy: 40 });
    const nobody = await signedInFarm();
    expect((await call(app, "POST", SPIN, nobody)).status).toBe(404);
  });

  it("two spins at once with Peachies for one: one plays, one is refused", async () => {
    const app = createApp(() => NOW, picks(49, 0, 1, 2));
    const { cookie, farmId } = await gambler({ gold: 3 });
    const results = await Promise.all([call(app, "POST", SPIN, cookie), call(app, "POST", SPIN, cookie)]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(await wallet(farmId)).toEqual({ gold: 1, energy: 950 });
  });
});

describe("BE-7: solitaire, for pages from before it left the casino", () => {
  const START = "/api/v1/me/casino/solitaire";
  const WIN = "/api/v1/me/casino/solitaire/wins";
  const app = createApp(() => NOW);

  it("free but for 5 energy; a win pays 10 Peachies", async () => {
    const { cookie, farmId } = await gambler({ gold: 0 });
    const res = await call(app, "POST", START, cookie);
    expect(res.status).toBe(201);
    const { gameId, stats } = await json(res);
    expect(gameId).toEqual(expect.any(String));
    expect(stats.energy.current).toBe(950);
    expect(await wallet(farmId)).toEqual({ gold: 0, energy: 950 });
    const won = await call(app, "POST", WIN, cookie, { gameId });
    expect(won.status).toBe(200);
    expect(await json(won)).toEqual({ goldWon: 10, items: [{ itemId: "gold", quantity: 10 }] });
    expect(await wallet(farmId)).toEqual({ gold: 10, energy: 950 });
  });

  it("each game is paid once, even with two claims at once", async () => {
    const { cookie, farmId } = await gambler({ gold: 3 });
    const { gameId } = await json(await call(app, "POST", START, cookie));
    const answers = await Promise.all([call(app, "POST", WIN, cookie, { gameId }), call(app, "POST", WIN, cookie, { gameId })]);
    expect(answers.map((r) => r.status).sort()).toEqual([200, 409]);
    expect((await json(await call(app, "POST", WIN, cookie, { gameId }))).error).toEqual({ code: "game_over", message: "This game is over." });
    expect(await wallet(farmId)).toEqual({ gold: 13, energy: 950 });
  });

  it("a new game replaces the unfinished one, which can't be won any more", async () => {
    const { cookie, farmId } = await gambler({ gold: 0 });
    const first = await json(await call(app, "POST", START, cookie));
    const second = await json(await call(app, "POST", START, cookie));
    expect(second.gameId).not.toBe(first.gameId);
    expect((await call(app, "POST", WIN, cookie, { gameId: first.gameId })).status).toBe(409);
    expect((await call(app, "POST", WIN, cookie, { gameId: second.gameId })).status).toBe(200);
    expect(await wallet(farmId)).toEqual({ gold: 10, energy: 900 });
  });

  it("too tired is refused and the unfinished game stays; no character 404; someone else's or no game can't be won", async () => {
    const { cookie, farmId } = await gambler({ gold: 0, energy: 90 });
    const { gameId } = await json(await call(app, "POST", START, cookie));
    const tired = await call(app, "POST", START, cookie);
    expect(tired.status).toBe(409);
    expect((await json(tired)).error).toEqual({ code: "too_tired", message: "You need 50 energy to play." });
    const other = await gambler({ gold: 0 });
    expect((await call(app, "POST", WIN, other.cookie, { gameId })).status).toBe(409);
    expect(await wallet(other.farmId)).toEqual({ gold: 0, energy: 1000 });
    for (const bad of [{}, { gameId: 4 }, "not json"]) expect((await call(app, "POST", WIN, cookie, bad)).status).toBe(400);
    expect((await call(app, "POST", WIN, cookie, { gameId })).status).toBe(200);
    expect(await wallet(farmId)).toEqual({ gold: 10, energy: 40 });
    expect((await call(app, "POST", START, await signedInFarm())).status).toBe(404);
  });
});

describe("CASINO-5, CASINO-6, CASINO-7: blackjack", () => {
  // Every die 0: the shuffle moves each card to the front in turn, so the deck runs
  // 2♠ 3♠ 4♠ 5♠ 6♠ … from the deal's point of view: you 2♠ + 4♠, the dealer 3♠ + 5♠ (see the test).
  it("deals (the cost taken), hides the dealer's second card, survives a reload", async () => {
    const app = createApp(() => NOW, picks(0));
    const { cookie, farmId } = await gambler();
    const res = await call(app, "POST", DEAL, cookie);
    expect(res.status).toBe(201);
    const { hand, stats } = await json(res);
    expect(hand.status).toBe("active");
    expect(hand.player).toHaveLength(2);
    expect(hand.dealer[1]).toBeNull();
    expect(hand.goldWon).toBe(0);
    expect(stats.energy.current).toBe(950);
    expect(await wallet(farmId)).toEqual({ gold: 8, energy: 950 });
    expect((await json(await call(app, "GET", DEAL, cookie))).hand).toEqual(hand);
    expect(await json(await call(app, "POST", DEAL, cookie))).toEqual({ error: { code: "hand_open", message: "Finish the hand you're playing first." } });
  });

  it("stand plays the dealer out; a win pays 3 once, a repeat is stale", async () => {
    const app = createApp(() => NOW, picks(0));
    const { cookie, farmId } = await gambler();
    const { hand } = await json(await call(app, "POST", DEAL, cookie));
    // Force a known hand: you 10 + 9, the dealer 10 + 7.
    await env.DB.prepare("update blackjack_hands set player = ?, dealer = ?, deck = ? where id = ?")
      .bind(
        JSON.stringify([{ rank: "10", suit: "hearts" }, { rank: "9", suit: "clubs" }]),
        JSON.stringify([{ rank: "10", suit: "spades" }, { rank: "7", suit: "diamonds" }]),
        JSON.stringify([{ rank: "2", suit: "hearts" }]),
        hand.id,
      )
      .run();
    const [first, second] = await Promise.all([
      call(app, "POST", MOVE, cookie, { handId: hand.id, turn: 0, action: "stand" }),
      call(app, "POST", MOVE, cookie, { handId: hand.id, turn: 0, action: "stand" }),
    ]);
    const answers = [await json(first), await json(second)];
    const won = answers.find((a) => !a.error)!;
    expect(won.hand).toMatchObject({ status: "won", playerTotal: 19, dealerTotal: 17, goldWon: 3, turn: 1 });
    expect(won.hand.dealer).toHaveLength(2);
    expect(answers.find((a) => a.error)!.error.code).toMatch(/stale_turn|hand_over/);
    expect(await wallet(farmId)).toEqual({ gold: 11, energy: 950 });
    expect((await json(await call(app, "GET", DEAL, cookie))).hand).toBeNull();
    expect((await json(await call(app, "POST", MOVE, cookie, { handId: hand.id, turn: 1, action: "hit" }))).error.code).toBe("hand_over");
  });

  it("hit to a bust loses; a stale turn is refused; bad input 400; someone else's hand 404", async () => {
    const app = createApp(() => NOW, picks(0));
    const { cookie, farmId } = await gambler();
    const { hand } = await json(await call(app, "POST", DEAL, cookie));
    await env.DB.prepare("update blackjack_hands set player = ?, deck = ? where id = ?")
      .bind(JSON.stringify([{ rank: "10", suit: "hearts" }, { rank: "9", suit: "clubs" }]), JSON.stringify([{ rank: "K", suit: "hearts" }]), hand.id)
      .run();
    expect((await json(await call(app, "POST", MOVE, cookie, { handId: hand.id, turn: 3, action: "hit" }))).error.code).toBe("stale_turn");
    const bust = await json(await call(app, "POST", MOVE, cookie, { handId: hand.id, turn: 0, action: "hit" }));
    expect(bust.hand).toMatchObject({ status: "bust", playerTotal: 29, goldWon: 0 });
    expect(await wallet(farmId)).toEqual({ gold: 8, energy: 950 });
    for (const bad of [{}, { handId: hand.id, turn: 0, action: "double" }, { handId: hand.id, turn: "0", action: "hit" }]) {
      expect((await call(app, "POST", MOVE, cookie, bad)).status).toBe(400);
    }
    expect((await call(app, "POST", MOVE, cookie, "not json")).status).toBe(400);
    const other = await gambler();
    expect((await call(app, "POST", MOVE, other.cookie, { handId: hand.id, turn: 1, action: "hit" })).status).toBe(404);
  });

  it("two deals at once: one hand, one charge", async () => {
    const app = createApp(() => NOW, picks(0));
    const { cookie, farmId } = await gambler();
    const results = await Promise.all([call(app, "POST", DEAL, cookie), call(app, "POST", DEAL, cookie)]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(await wallet(farmId)).toEqual({ gold: 8, energy: 950 });
  });

  it("broke and tired are refused", async () => {
    const app = createApp(() => NOW, picks(0));
    const { cookie } = await gambler({ gold: 1 });
    expect((await json(await call(app, "POST", DEAL, cookie))).error.code).toBe("no_gold");
    const tired = await gambler({ energy: 0 });
    expect((await json(await call(app, "POST", DEAL, tired.cookie))).error.code).toBe("too_tired");
  });

  it("deleting the character removes the hands", async () => {
    const app = createApp(() => NOW, picks(0));
    const { cookie, farmId } = await gambler();
    await call(app, "POST", DEAL, cookie);
    expect((await call(app, "DELETE", "/api/v1/me", cookie)).status).toBe(204);
    expect(await env.DB.prepare("select count(*) as n from blackjack_hands where farm_id = ?").bind(farmId).first<{ n: number }>()).toEqual({ n: 0 });
  });
});
