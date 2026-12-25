import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { hashToken } from "../../src/auth/session";
import { createApp } from "../../src/index";
import { NOW, call, picks, putInBattle, signedInFarm } from "../helpers/session";

// Covers the tiers of all six tools (server side): docs/design/skills.md (SKILL-10),
// farming.md (FARM-11), combat.md (COMBAT-11), town.md (TOWN-7) and dogs.md (DOG-8).

let players = 0;
type App = ReturnType<typeof createApp>;

async function player(app: App, items: Record<string, number>, energy = 1000) {
  const cookie = await signedInFarm();
  expect((await call(app, "POST", "/api/v1/me/character", cookie, { userName: `MerryMole${100 + ++players}`, iconId: "fox" })).status).toBe(201);
  const farmId = (await env.DB.prepare("select farm_id from sessions where token_hash = ?").bind(await hashToken(cookie.split("=")[1]!)).first<{ farm_id: string }>())!.farm_id;
  await env.DB.prepare("update characters set energy = ? where farm_id = ?").bind(energy, farmId).run();
  for (const [itemId, quantity] of Object.entries(items)) {
    await env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?, ?, ?)").bind(farmId, itemId, quantity).run();
  }
  return { cookie, farmId };
}
const energyOf = async (farmId: string) => (await env.DB.prepare("select energy from characters where farm_id = ?").bind(farmId).first<{ energy: number }>())!.energy;
const json = async (res: Response) => (await res.json()) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any -- answers are checked field by field

const GATHERS = [
  ["fishing-pole", "/api/v1/me/fishing/casts", { spotId: "puddlewick-pond" }, 31],
  ["pickaxe", "/api/v1/me/mining/swings", { tunnelId: "sproutstone-tunnel" }, 21],
  ["axe", "/api/v1/me/foraging/forages", { woodlandId: "blossomwood-grove" }, 21],
] as const;

describe("SKILL-10, GATHER-9: a better tool finds more often", () => {
  it.each(GATHERS)("Diamond %s at level 1: the lowest d100 that finds, and one below", async (kind, path, body, from) => {
    for (const [roll, finds] of [[from, true], [from - 1, false]] as const) {
      const app = createApp(() => NOW, picks(roll - 1, 0, 0));
      const { cookie } = await player(app, { [`diamond-${kind}`]: 1 });
      const answer = await json(await call(app, "POST", path, cookie, body));
      expect((answer.find ?? answer.catch ?? null) !== null).toBe(finds);
    }
  });
});

const slot = (farmId: string, n: number, days: number, last: number | null) =>
  env.DB.prepare("insert into field_slots (farm_id, slot, crop, planted_day, watered_days, last_watered_day) values (?, ?, 'strawberry', 0, ?, ?)").bind(farmId, n, days, last).run();

describe("FARM-6, FARM-11: the Watering can", () => {
  it.each([["watering-can", 6], ["stone-watering-can", 6], ["copper-watering-can", 6], ["iron-watering-can", 5], ["gold-watering-can", 5], ["diamond-watering-can", 4], ["darksteel-watering-can", 4], ["mythreal-watering-can", 3], ["adamantine-watering-can", 3], ["necronium-watering-can", 2]])("%s: %s energy a crop, one, a plot or every plot", async (can, each) => {
    const app = createApp(() => NOW, picks(0));
    const { cookie, farmId } = await player(app, { [can]: 1 });
    for (const n of [1, 2, 3, 4]) await slot(farmId, n, 1, null);
    expect((await call(app, "POST", "/api/v1/me/field/waterings", cookie, { slot: 1 })).status).toBe(200);
    expect(await energyOf(farmId)).toBe(1000 - each);
    await env.DB.prepare("update field_slots set last_watered_day = 0 where farm_id = ? and slot = 2").bind(farmId).run();
    expect(await json(await call(app, "POST", "/api/v1/me/field/waterings", cookie, {}))).toMatchObject({ watered: 2 });
    expect(await energyOf(farmId)).toBe(1000 - each * 3);
    await env.DB.prepare("update field_slots set last_watered_day = null where farm_id = ?").bind(farmId).run();
    expect((await call(app, "POST", "/api/v1/me/field/all", cookie, { action: "water" })).status).toBe(200);
    expect(await energyOf(farmId)).toBe(1000 - each * 7);
  });

  it("5 energy isn't enough for the Wooden can", async () => {
    const app = createApp(() => NOW, picks(0));
    const { cookie, farmId } = await player(app, { "watering-can": 1 }, 5);
    await slot(farmId, 1, 1, null);
    for (const body of [{ slot: 1 }, {}]) expect((await json(await call(app, "POST", "/api/v1/me/field/waterings", cookie, body))).error.code).toBe("too_tired");
  });

  it("SKILL-10: a better can makes abundant harvests likelier, one at a time and all at once", async () => {
    for (const [roll, abundant] of [[21, true], [20, false]] as const) {
      const app = createApp(() => NOW, picks(roll - 1, 2));
      const { cookie, farmId } = await player(app, { "diamond-watering-can": 1 });
      await env.DB.prepare("update characters set day_count = 12 where farm_id = ?").bind(farmId).run();
      await slot(farmId, 1, 10, 11);
      expect(await json(await call(app, "POST", "/api/v1/me/field/harvests", cookie, { slot: 1 }))).toMatchObject({ abundant });
      await slot(farmId, 1, 10, 11);
      const again = createApp(() => NOW, picks(roll - 1, 2));
      expect((await json(await call(again, "POST", "/api/v1/me/field/all", cookie, { action: "harvest" }))).crops).toBe(abundant ? 2 : 1);
    }
  });
});

describe("COMBAT-5, COMBAT-6, COMBAT-11: the Sword", () => {
  const fight = async (sword: Record<string, number>, action: string, ...dice: number[]) => {
    const app = createApp(() => NOW, picks(0), undefined, picks(...dice));
    const { cookie, farmId } = await player(app, sword);
    const battle = await putInBattle(farmId, "sasquatch", 20);
    return json(await call(app, "POST", "/api/v1/me/battle/turns", cookie, { battleId: battle.id, turn: 0, requestId: "a", action }));
  };

  it.each([["sword", 1], ["stone-sword", 2], ["copper-sword", 3], ["iron-sword", 4], ["gold-sword", 5], ["diamond-sword", 6], ["darksteel-sword", 7], ["mythreal-sword", 8], ["adamantine-sword", 9], ["necronium-sword", 10]])("%s: the lowest hit is %s", async (sword, amount) => {
    expect((await fight({ [sword]: 1 }, "attack", 0)).events[0]).toEqual({ type: "you_hit", amount });
  });

  it("COMBAT-13: a Sword's bonus and the Combat level help it hit", async () => {
    // Combat level 1 against a level 1 monster: 51 with a Wooden Sword, 96 with a Necronium one.
    const at = async (sword: string, roll: number) => (await fight({ [sword]: 1 }, "attack", roll - 1, 0, 1, 99)).events[0].type;
    expect([await at("sword", 51), await at("sword", 52), await at("necronium-sword", 96), await at("necronium-sword", 97)]).toEqual(["you_hit", "you_miss", "you_hit", "you_miss"]);
  });

  it("COMBAT-6, SKILL-10: Run always works, with any Sword or none", async () => {
    expect((await fight({ "diamond-sword": 1 }, "run", 0)).battle.status).toBe("fled");
    expect((await fight({}, "run", 0)).battle.status).toBe("fled");
  });
});

describe("ANIMAL-8, DOG-4, DOG-8: the Milk pail", () => {
  const ranch = async (app: App, items: Record<string, number>) => {
    const p = await player(app, items);
    await env.DB.prepare("update characters set barns = 1, dog_beds = 1 where farm_id = ?").bind(p.farmId).run();
    const id = crypto.randomUUID();
    await env.DB.prepare("insert into cows (id, farm_id, barn, stall, name, fed_day, created_at) values (?, ?, 1, 1, 'Moo', 0, 0)").bind(id, p.farmId).run();
    const dog = crypto.randomUUID();
    await env.DB.prepare("insert into dogs (id, farm_id, bed, name, coat, fed_day, created_at) values (?, ?, 1, 'Pip', 'blenheim', 0, 0)").bind(dog, p.farmId).run();
    return { ...p, id, dog };
  };

  it("SKILL-10: a Diamond pail gives milk and dog finds on a lower roll", async () => {
    // NOW's month may be blessed; the bonus is read from the same roll with a Wooden pail.
    const lowest = async (pail: string, path: string, body: (r: Awaited<ReturnType<typeof ranch>>) => object, got: (a: Record<string, any>) => boolean) => { // eslint-disable-line @typescript-eslint/no-explicit-any -- as above
      for (let roll = 1; roll <= 100; roll += 1) {
        if (![1, 11, 36, 46].includes(roll)) continue;
        const app = createApp(() => NOW, picks(roll - 1, 0));
        const r = await ranch(app, { [pail]: 1 });
        if (got(await json(await call(app, "POST", path, r.cookie, body(r))))) return roll;
      }
      return null;
    };
    const milk = (pail: string) => lowest(pail, "/api/v1/me/cows/milkings", (r) => ({ cowId: r.id }), (a) => a.milked[0].milk);
    const find = (pail: string) => lowest(pail, "/api/v1/me/dogs/adventures", (r) => ({ dogId: r.dog }), (a) => a.adventures[0].found !== null);
    expect((await milk("milk-pail"))! - (await milk("diamond-milk-pail"))!).toBe(25);
    expect((await find("milk-pail"))! - (await find("diamond-milk-pail"))!).toBe(25);
  });

  it("DOG-8: no pail, no adventure, one dog or all; nothing is taken", async () => {
    const app = createApp(() => NOW, picks(99, 0));
    const r = await ranch(app, {});
    for (const body of [{ dogId: r.dog }, { all: true }]) {
      const res = await call(app, "POST", "/api/v1/me/dogs/adventures", r.cookie, body);
      expect(res.status).toBe(409);
      expect(await res.json()).toEqual({ error: { code: "no_milk_pail", message: "You need a milk pail. Daisy has one for you in Peachyville." } });
    }
    expect(await energyOf(r.farmId)).toBe(1000);
  });

  it("ANIMAL-8: any tier counts as a pail", async () => {
    const app = createApp(() => NOW, picks(99, 0));
    const r = await ranch(app, { "stone-milk-pail": 1 });
    expect((await call(app, "POST", "/api/v1/me/cows/milkings", r.cookie, { cowId: r.id })).status).toBe(200);
    expect((await call(app, "POST", "/api/v1/me/dogs/adventures", r.cookie, { all: true })).status).toBe(200);
  });
});

describe("TOWN-7: the other shops' tools", () => {
  it.each([["petunia", "watering-can", 1000], ["marnie", "sword", 500], ["daisy", "milk-pail", 500]] as const)("%s has the free %s and an Iron one", async (shop, kind, price) => {
    const app = createApp(() => NOW, picks(0));
    const { cookie } = await player(app, { gold: 2000 });
    const { stock } = await json(await call(app, "GET", `/api/v1/me/${shop}`, cookie));
    expect(stock.filter((s: { itemId: string }) => s.itemId.endsWith(kind))).toEqual([{ itemId: kind, price: 0 }, { itemId: `iron-${kind}`, price }]);
    expect(await json(await call(app, "POST", `/api/v1/me/${shop}/purchases`, cookie, { itemId: `iron-${kind}` }))).toMatchObject({ goldSpent: price });
    expect((await call(app, "POST", `/api/v1/me/${shop}/purchases`, cookie, { itemId: `gold-${kind}` })).status).toBe(400);
  });
});
