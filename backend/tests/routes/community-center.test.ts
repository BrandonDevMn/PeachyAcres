import { DEFAULT_AVATAR } from "../../src/shared/avatar";
import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import { hashToken } from "../../src/auth/session";
import { createApp } from "../../src/index";
import { call } from "../helpers/session";

// Covers docs/design/community.md (server side). The town's weeks are shared by every
// player, so each test starts with no weeks, gifts or mail, and moves its own clock.

const MONDAY = Date.UTC(2027, 1, 1); // Monday 1 February 2027
const week = (n: number, hours = 12) => MONDAY + n * 7 * 86_400_000 + hours * 3_600_000;
const at = (t: number) => createApp(() => t);

beforeEach(async () => {
  await env.DB.batch([
    env.DB.prepare("delete from community_weeks"),
    env.DB.prepare("delete from community_gifts"),
    env.DB.prepare("delete from mail"),
  ]);
});

let players = 0;

/** A player with a character, a long session, and these items. */
async function player(items: Record<string, number> = {}) {
  const farmId = crypto.randomUUID();
  const token = crypto.randomUUID();
  await env.DB.batch([
    env.DB.prepare("insert into farms (id, created_at) values (?, ?)").bind(farmId, MONDAY),
    env.DB.prepare("insert into sessions (token_hash, farm_id, created_at, expires_at) values (?, ?, ?, ?)").bind(
      await hashToken(token),
      farmId,
      MONDAY,
      MONDAY + 400 * 86_400_000,
    ),
  ]);
  const cookie = `pa_session=${token}`;
  const userName = `GentleGoose${500 + ++players}`;
  expect((await call(at(MONDAY), "POST", "/api/v1/me/character", cookie, { userName, iconId: "frog" })).status).toBe(201);
  for (const [itemId, quantity] of Object.entries(items)) {
    await env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?, ?, ?)").bind(farmId, itemId, quantity).run();
  }
  return { cookie, farmId, userName };
}

const json = async (res: Response) => (await res.json()) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any -- answers are checked field by field
const give = (t: number, cookie: string, quantity: unknown) => call(at(t), "POST", "/api/v1/me/community/gifts", cookie, { quantity });
const view = async (t: number, cookie: string) => json(await call(at(t), "GET", "/api/v1/me/community", cookie));
const qty = async (farmId: string, itemId: string) =>
  (await env.DB.prepare("select quantity from inventory where farm_id = ? and item_id = ?").bind(farmId, itemId).first<{ quantity: number }>())?.quantity ?? 0;

describe("COMM-1: this week's goal", () => {
  it("the first week asks for 20 Wood Planks, tier 1; the shape is pinned", async () => {
    const p = await player();
    const res = await call(at(week(0)), "GET", "/api/v1/me/community", p.cookie);
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(await res.json()).toEqual({
      week: { startsAt: MONDAY, endsAt: MONDAY + 7 * 86_400_000, itemId: "wood-planks", goal: 20, total: 0, reached: false, tier: 1, afterMiss: false },
      leaders: [],
      you: { place: null, given: 0 },
    });
  });

  it("needs a character", async () => {
    const farmId = crypto.randomUUID();
    const token = crypto.randomUUID();
    await env.DB.batch([
      env.DB.prepare("insert into farms (id, created_at) values (?, ?)").bind(farmId, MONDAY),
      env.DB.prepare("insert into sessions (token_hash, farm_id, created_at, expires_at) values (?, ?, ?, ?)").bind(await hashToken(token), farmId, MONDAY, MONDAY + 1e10),
    ]);
    const cookie = `pa_session=${token}`;
    expect((await call(at(week(0)), "GET", "/api/v1/me/community", cookie)).status).toBe(404);
    expect((await give(week(0), cookie, 1)).status).toBe(404);
  });
});

describe("COMM-3, COMM-4: giving", () => {
  it("takes everything offered, even past the goal; ranks by amount, ties to the first there", async () => {
    const a = await player({ "wood-planks": 11 });
    const b = await player({ "wood-planks": 12 });
    const c = await player({ "wood-planks": 5 });
    const first = await json(await give(week(0, 1), a.cookie, 11));
    expect(first.week).toMatchObject({ total: 11, reached: false });
    expect(first.you).toEqual({ place: 1, given: 11 });
    expect(first.items).toEqual([]);
    expect(await qty(a.farmId, "wood-planks")).toBe(0);

    await give(week(0, 2), c.cookie, 5);
    const last = await json(await give(week(0, 140), b.cookie, 12));
    expect(last.week).toMatchObject({ total: 28, goal: 20, reached: true });
    expect(last.leaders).toEqual([
      { place: 1, userName: b.userName, iconId: "frog", avatar: DEFAULT_AVATAR, armor: null, given: 12 },
      { place: 2, userName: a.userName, iconId: "frog", avatar: DEFAULT_AVATAR, armor: null, given: 11 },
      { place: 3, userName: c.userName, iconId: "frog", avatar: DEFAULT_AVATAR, armor: null, given: 5 },
    ]);
    expect(last.you).toEqual({ place: 1, given: 12 });
  });

  it("a tie goes to whoever reached it first", async () => {
    const a = await player({ "wood-planks": 6 });
    const b = await player({ "wood-planks": 6 });
    await give(week(0, 1), b.cookie, 3);
    await give(week(0, 2), a.cookie, 6);
    await give(week(0, 3), b.cookie, 3);
    expect((await view(week(0, 4), a.cookie)).leaders.map((l: { userName: string }) => l.userName)).toEqual([a.userName, b.userName]);
  });

  it("refuses more than you have, the wrong amounts, and bad bodies", async () => {
    const a = await player({ "wood-planks": 2, stone: 9 });
    expect((await give(week(0), a.cookie, 3)).status).toBe(409);
    expect(await qty(a.farmId, "wood-planks")).toBe(2);
    expect((await give(week(0), a.cookie, 0)).status).toBe(400);
    expect((await give(week(0), a.cookie, 1.5)).status).toBe(400);
    expect((await call(at(week(0)), "POST", "/api/v1/me/community/gifts", a.cookie, "not json")).status).toBe(400);
    // Only this week's item: stone doesn't count in wood week.
    expect((await give(week(0), a.cookie, 2)).status).toBe(200);
    expect(await qty(a.farmId, "stone")).toBe(9);
    // Leaves the rest in the Bag.
    const b = await player({ "wood-planks": 5 });
    expect((await json(await give(week(0), b.cookie, 2))).items).toEqual([{ itemId: "wood-planks", quantity: 3 }]);
  });

  it("works during a battle", async () => {
    const a = await player({ "wood-planks": 1 });
    await env.DB.prepare("insert into battles (id, farm_id, enemy, place_id, enemy_hp, enemy_hp_max, created_at, updated_at) values ('b1', ?, 'sasquatch', 'blossomwood-grove', 6, 6, 0, 0)")
      .bind(a.farmId)
      .run();
    expect((await give(week(0), a.cookie, 1)).status).toBe(200);
  });
});

describe("COMM-2, COMM-4, COMM-5: the week ends: medals by mail, then the next goal", () => {
  it("met: the top 3 get letters at the week's tier, and stone comes next", async () => {
    const [a, b, c, d] = [await player({ "wood-planks": 9 }), await player({ "wood-planks": 8 }), await player({ "wood-planks": 7 }), await player({ "wood-planks": 6 })];
    await give(week(0, 1), a.cookie, 9);
    await give(week(0, 2), b.cookie, 8);
    await give(week(0, 3), c.cookie, 7);
    await give(week(0, 4), d.cookie, 6);

    const mailA = await json(await call(at(week(1, 0)), "GET", "/api/v1/me/mail", a.cookie));
    expect(mailA).toMatchObject({ gifts: [], letters: [{ id: expect.any(String), place: 1, tier: 1, itemId: "gold-medal-1", quantity: 1, weekStart: MONDAY }] });
    expect((await json(await call(at(week(1)), "GET", "/api/v1/me/mail", b.cookie))).letters[0]).toMatchObject({ place: 2, itemId: "silver-medal-1" });
    expect((await json(await call(at(week(1)), "GET", "/api/v1/me/mail", c.cookie))).letters[0]).toMatchObject({ place: 3, itemId: "bronze-medal-1" });
    expect((await json(await call(at(week(1)), "GET", "/api/v1/me/mail", d.cookie))).letters).toEqual([]);
    // Settled once: reading again makes no second letter.
    expect((await json(await call(at(week(1, 30)), "GET", "/api/v1/me/mail", a.cookie))).letters).toHaveLength(1);

    expect((await view(week(1), a.cookie)).week).toMatchObject({ itemId: "stone", goal: 20, tier: 1, total: 0, afterMiss: false });
  });

  it("two met weeks start loop 2: 30 Wood Planks, tier 2", async () => {
    const a = await player({ "wood-planks": 50, stone: 20 });
    await give(week(0), a.cookie, 20);
    await give(week(1), a.cookie, 20);
    expect((await view(week(2), a.cookie)).week).toMatchObject({ itemId: "wood-planks", goal: 30, tier: 2 });
    await give(week(2), a.cookie, 30);
    await call(at(week(3)), "GET", "/api/v1/me/mail", a.cookie);
    const letters = (await json(await call(at(week(3)), "GET", "/api/v1/me/mail", a.cookie))).letters as { itemId: string }[];
    expect(letters.map((l) => l.itemId).sort()).toEqual(["gold-medal-1", "gold-medal-1", "gold-medal-2"]);
  });

  it("COMM-1: a Trout week from before they stopped plays out, and the next loop follows it", async () => {
    const a = await player({ trout: 20 });
    await view(week(0), a.cookie);
    await env.DB.prepare("update community_weeks set step = 2, item_id = 'trout'").run();
    expect((await view(week(0), a.cookie)).week).toMatchObject({ itemId: "trout", goal: 20, tier: 1 });
    await give(week(0), a.cookie, 20);
    expect((await view(week(1), a.cookie)).week).toMatchObject({ itemId: "wood-planks", goal: 30, tier: 2, afterMiss: false });
  });

  it("missed: no medals, and the loop starts over at 20 Wood Planks with Bonnie's missed line", async () => {
    const a = await player({ "wood-planks": 20, stone: 5 });
    await give(week(0), a.cookie, 20);
    await give(week(1), a.cookie, 5); // stone week: 5 of 20
    expect((await json(await call(at(week(2)), "GET", "/api/v1/me/mail", a.cookie))).letters).toHaveLength(1); // only week 0's
    expect((await view(week(2), a.cookie)).week).toMatchObject({ itemId: "wood-planks", goal: 20, tier: 1, afterMiss: true });
  });

  it("a week already settled (by a call racing this one) gets no second letters", async () => {
    const a = await player({ "wood-planks": 20 });
    await give(week(0), a.cookie, 20);
    await env.DB.prepare("update community_weeks set settled = 1").run();
    expect((await json(await call(at(week(1)), "GET", "/api/v1/me/mail", a.cookie))).letters).toEqual([]);
    expect((await view(week(1), a.cookie)).week).toMatchObject({ itemId: "stone" });
  });

  it("a week nobody played counts as missed", async () => {
    const a = await player({ "wood-planks": 20 });
    await give(week(0), a.cookie, 20);
    expect((await view(week(2), a.cookie)).week).toMatchObject({ itemId: "wood-planks", afterMiss: true });
    // Week 0's medal still arrives.
    expect((await json(await call(at(week(2)), "GET", "/api/v1/me/mail", a.cookie))).letters[0]).toMatchObject({ itemId: "gold-medal-1" });
  });
});

describe("COMM-8: the mailbox: take a letter's medal and the letter goes", () => {
  it("moves the medal to the Bag, stacking by colour and tier", async () => {
    const a = await player({ "wood-planks": 40, "gold-medal-1": 1 });
    await give(week(0), a.cookie, 20);
    const { letters } = await json(await call(at(week(1)), "GET", "/api/v1/me/mail", a.cookie));
    const taken = await call(at(week(1)), "POST", "/api/v1/me/mail/takes", a.cookie, { letterId: letters[0].id });
    expect(taken.status).toBe(200);
    expect(await taken.json()).toEqual({
      letters: [],
      items: [
        { itemId: "wood-planks", quantity: 20 },
        { itemId: "gold-medal-1", quantity: 2 },
      ],
    });
    // A second take finds nothing.
    expect((await call(at(week(1)), "POST", "/api/v1/me/mail/takes", a.cookie, { letterId: letters[0].id })).status).toBe(404);
  });

  it("only your own letters; bad bodies are refused", async () => {
    const a = await player({ "wood-planks": 20 });
    const b = await player();
    await give(week(0), a.cookie, 20);
    const { letters } = await json(await call(at(week(1)), "GET", "/api/v1/me/mail", a.cookie));
    expect((await call(at(week(1)), "POST", "/api/v1/me/mail/takes", b.cookie, { letterId: letters[0].id })).status).toBe(404);
    expect(await qty(b.farmId, "gold-medal-1")).toBe(0);
    expect((await call(at(week(1)), "POST", "/api/v1/me/mail/takes", b.cookie, { letterId: 7 })).status).toBe(400);
    expect((await call(at(week(1)), "POST", "/api/v1/me/mail/takes", b.cookie, "nope")).status).toBe(400);
  });

  it("medals can't be sold", async () => {
    const a = await player({ "gold-medal-1": 1 });
    for (const shop of ["gill", "rocky", "petunia", "walter", "marnie"]) {
      expect((await call(at(week(0)), "POST", `/api/v1/me/${shop}/sales`, a.cookie, { itemId: "gold-medal-1", quantity: 1 })).status).toBe(400);
    }
  });

  it("deleting the account removes its gifts and mail", async () => {
    const a = await player({ "wood-planks": 20 });
    await give(week(0), a.cookie, 20);
    await call(at(week(1)), "GET", "/api/v1/me/mail", a.cookie);
    expect((await call(at(week(1)), "DELETE", "/api/v1/me", a.cookie)).status).toBe(204);
    const left = await env.DB.prepare("select (select count(*) from community_gifts where farm_id = ?1) + (select count(*) from mail where farm_id = ?1) as n").bind(a.farmId).first<{ n: number }>();
    expect(left!.n).toBe(0);
  });
});
