import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { hashToken } from "../../src/auth/session";
import { createApp } from "../../src/index";
import { call, picks } from "../helpers/session";

// Covers docs/design/time.md (server side). The month is the server's, in UTC, so
// each test runs the app at the 15th of a 2027 month. Gather dice and battle dice are separate.

const at = (month: number) => Date.UTC(2027, month - 1, 15);
const app = (month: number, gather: number[] = [99, 0], battle: number[] = [19]) =>
  createApp(() => at(month), picks(...gather), undefined, picks(...battle));

let players = 0;

/** A farm with a session valid at the given month, a character, and every tool. */
async function player(month: number) {
  const farmId = crypto.randomUUID();
  const token = crypto.randomUUID();
  await env.DB.batch([
    env.DB.prepare("insert into farms (id, created_at) values (?, ?)").bind(farmId, at(month)),
    env.DB.prepare("insert into sessions (token_hash, farm_id, created_at, expires_at) values (?, ?, ?, ?)").bind(
      await hashToken(token),
      farmId,
      at(month),
      at(12) + 1_000_000,
    ),
  ]);
  const cookie = `pa_session=${token}`;
  const made = await call(app(month), "POST", "/api/v1/me/character", cookie, { userName: `TidyTulip${900 + ++players}`, iconId: "fox" });
  expect(made.status).toBe(201);
  for (const tool of ["axe", "sword", "fishing-pole", "pickaxe"]) {
    await env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?, ?, 1)").bind(farmId, tool).run();
  }
  return { cookie, farmId };
}

const stats = async (farmId: string) =>
  (await env.DB.prepare("select energy, health from characters where farm_id = ?").bind(farmId).first<{ energy: number; health: number }>())!;

const json = async (res: Response) => (await res.json()) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any -- test answers are checked field by field

describe("TIME-7, TIME-10: GET /api/v1/blessing: this month's blessing, by name", () => {
  const NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

  it.each(NAMES.map((name, i) => [i + 1, name] as const))("month %s is the Blessing of %s", async (month, name) => {
    const res = await call(app(month), "GET", "/api/v1/blessing");
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const body = await json(res);
    expect(body).toEqual({ month, blessing: { month, name: `Blessing of ${name}`, text: expect.any(String) } });
  });

  it("pins the shape; no session needed", async () => {
    expect(await json(await call(app(12), "GET", "/api/v1/blessing"))).toEqual({
      month: 12,
      blessing: {
        month: 12,
        name: "Blessing of December",
        text: "Your animals are extra generous this month: milk, eggs and dog finds come 10% more often.",
      },
    });
    expect(await json(await call(app(3), "GET", "/api/v1/blessing"))).toEqual({
      month: 3,
      blessing: { month: 3, name: "Blessing of March", text: "Fishing finds something more often this month: 60% instead of 50%." },
    });
  });

  it("goes by UTC: the last moment of March is still March", async () => {
    const lastOfMarch = createApp(() => Date.UTC(2027, 2, 31, 23, 59, 59));
    expect((await json(await call(lastOfMarch, "GET", "/api/v1/blessing"))).month).toBe(3);
  });
});

describe("TIME-8, TIME-9: January and February: the maximum grows, and is cut when the month ends", () => {
  it("January: sleep fills energy to 110 of 110; February cuts it to 100", async () => {
    const { cookie, farmId } = await player(1);
    const slept = await json(await call(app(1), "POST", "/api/v1/me/sleep", cookie));
    expect(slept.stats).toEqual({ energy: { current: 110, max: 110 }, health: { current: 10, max: 10 } });
    expect((await json(await call(app(1), "GET", "/api/v1/me/character", cookie))).character.stats.energy).toEqual({ current: 110, max: 110 });
    expect((await stats(farmId)).energy).toBe(110);

    const feb = await json(await call(app(2), "GET", "/api/v1/me/character", cookie));
    expect(feb.character.stats.energy).toEqual({ current: 100, max: 100 });
    expect((await stats(farmId)).energy).toBe(100);
  });

  it("February: sleep fills health to 11 of 11; March cuts it to 10", async () => {
    const { cookie, farmId } = await player(2);
    const slept = await json(await call(app(2), "POST", "/api/v1/me/sleep", cookie));
    expect(slept.stats).toEqual({ energy: { current: 100, max: 100 }, health: { current: 11, max: 11 } });
    expect((await stats(farmId)).health).toBe(11);
    await call(app(3), "GET", "/api/v1/me/inventory", cookie);
    expect(await stats(farmId)).toEqual({ energy: 100, health: 10 });
  });

  it("an old 10-energy character gets 11 in January", async () => {
    const { cookie, farmId } = await player(1);
    await env.DB.prepare("update characters set energy_max = 10, energy = 10 where farm_id = ?").bind(farmId).run();
    expect((await json(await call(app(1), "POST", "/api/v1/me/sleep", cookie))).stats.energy).toEqual({ current: 11, max: 11 });
  });

  it("spending in January starts from the bonus: 110 - 10 = 100", async () => {
    const { cookie } = await player(1);
    await call(app(1), "POST", "/api/v1/me/sleep", cookie);
    const cast = await json(await call(app(1, [99, 0]), "POST", "/api/v1/me/fishing/casts", cookie, { spotId: "puddlewick-pond" }));
    expect(cast.stats.energy).toEqual({ current: 100, max: 110 });
  });
});

describe("TIME-8: March, April, May: each gather finds on a d100 of 41 or more", () => {
  const CASES = [
    [3, "/api/v1/me/fishing/casts", { spotId: "puddlewick-pond" }, "catch"],
    [4, "/api/v1/me/foraging/forages", { woodlandId: "blossomwood-grove" }, "find"],
    [5, "/api/v1/me/mining/swings", { tunnelId: "sproutstone-tunnel" }, "find"],
  ] as const;

  it.each(CASES)("month %s, %s: 41 finds, 40 misses; in December 41 misses", async (month, path, body, key) => {
    const { cookie } = await player(month);
    expect((await json(await call(app(month, [40, 0]), "POST", path, cookie, body)))[key]).not.toBeNull();
    expect((await json(await call(app(month, [39, 0]), "POST", path, cookie, body)))[key]).toBeNull();
    // Only its own month: the other gathers' months don't help.
    const other = CASES.find((c) => c[0] !== month)![0];
    expect((await json(await call(app(other, [40, 0]), "POST", path, cookie, body)))[key]).toBeNull();
  });
});

describe("TIME-8: June: a catch's second roll is a d100; 58 or more is the pond's own fish", () => {
  it("58 is the Bloom Bass, 57 a Trout; d6 is null", async () => {
    const { cookie } = await player(6);
    const bass = await json(await call(app(6, [99, 57]), "POST", "/api/v1/me/fishing/casts", cookie, { spotId: "puddlewick-pond" }));
    expect(bass).toMatchObject({ roll: 100, d6: null, catch: { itemId: "bloom-bass", quantity: 1 } });
    const trout = await json(await call(app(6, [99, 56]), "POST", "/api/v1/me/fishing/casts", cookie, { spotId: "puddlewick-pond" }));
    expect(trout).toMatchObject({ d6: null, catch: { itemId: "trout", quantity: 1 } });
  });
});

describe("TIME-8: July and August: the seasonal jewel and discovery on a d10 of 9 or 10", () => {
  it("July: a 9 is the jewel; in December a 9 is Stone", async () => {
    const { cookie } = await player(7);
    const swing = (month: number) => call(app(month, [99, 8]), "POST", "/api/v1/me/mining/swings", cookie, { tunnelId: "sproutstone-tunnel" });
    expect((await json(await swing(7))).find).toEqual({ itemId: "bloomstone", quantity: 1 });
    expect((await json(await swing(12))).find).toEqual({ itemId: "stone", quantity: 1 });
    expect((await json(await swing(8))).find).toEqual({ itemId: "stone", quantity: 1 });
  });

  it("August: a 9 is the discovery; in July a 9 is Oak Wood", async () => {
    const { cookie } = await player(8);
    const forage = (month: number) =>
      call(app(month, [99, 8]), "POST", "/api/v1/me/foraging/forages", cookie, { woodlandId: "blossomwood-grove" });
    expect((await json(await forage(8))).find).toEqual({ itemId: "fairy-truffle", quantity: 1 });
    expect((await json(await forage(7))).find).toEqual({ itemId: "oak-wood", quantity: 1 });
  });
});

describe("TIME-8: monsters after a miss: a d20 of 1-2 usually, 1 in September, 1-4 in October", () => {
  const gather = (month: number, d20: number, cookie: string) =>
    call(app(month, [0], [d20 - 1]), "POST", "/api/v1/me/mining/swings", cookie, { tunnelId: "sproutstone-tunnel" });

  it.each([
    [9, 1, true],
    [9, 2, false],
    [10, 4, true],
    [10, 5, false],
    [12, 2, true],
    [12, 3, false],
  ])("month %s, d20 %s: battle %s", async (month, d20, starts) => {
    const { cookie } = await player(month);
    const answer = await json(await gather(month, d20, cookie));
    expect(answer.battle !== undefined).toBe(starts);
  });

  it("the News Board says the new odds", async () => {
    const text = async (month: number) => (await json(await call(app(month), "GET", "/api/v1/blessing"))).blessing.text;
    expect(await text(9)).toBe("Fewer monsters this month: 5% instead of 10% when you find nothing.");
    expect(await text(10)).toBe("More monsters this month: 20% instead of 10% when you find nothing. Watch out!");
  });
});

describe("TIME-8: November: a seed planted now starts with 1 watered day", () => {
  it.each([
    [11, 1],
    [12, 0],
  ])("month %s: %s watered day", async (month, days) => {
    const { cookie, farmId } = await player(month);
    await env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?, 'strawberry-seeds', 2)").bind(farmId).run();
    const planted = await json(await call(app(month), "POST", "/api/v1/me/field/plantings", cookie, { slot: 1 }));
    expect(planted.slots[0]).toMatchObject({ crop: "strawberry", wateredDays: days, wateredToday: false, ripe: false });
    // The head start stays after November ends.
    const later = await json(await call(app(12), "GET", "/api/v1/me/field", cookie));
    expect(later.slots[0].wateredDays).toBe(days);
  });
});
