import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { hashToken } from "../../src/auth/session";
import { createApp } from "../../src/index";
import { FISH, FISHE_DEX, FISH_SET_IDS, RARITIES, fishNumber, numberText, rarityOf, setOf } from "../../src/shared/fish";
import { NOW, call, picks, signedInFarm } from "../helpers/session";

// Covers docs/design/fishing.md FISH-10 and FISH-11 (server side): what's in the Fishe-dex.

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- answers are checked field by field
const json = async (res: Response) => (await res.json()) as Record<string, any>;
let made = 0;
async function player(items: Record<string, number> = {}) {
  const cookie = await signedInFarm();
  const farmId = (await env.DB.prepare("select farm_id from sessions where token_hash = ?").bind(await hashToken(cookie.split("=")[1]!)).first<{ farm_id: string }>())!.farm_id;
  await env.DB.prepare("insert into characters (farm_id, user_name, user_name_key, icon_id, created_at, energy, energy_max, day_count, energy_x10) values (?, ?, ?, 'fox', ?, 1000, 1000, 4, 1)").bind(farmId, `Dex ${++made}`, `dex ${made}`, NOW).run();
  for (const [itemId, quantity] of Object.entries(items)) await env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?, ?, ?)").bind(farmId, itemId, quantity).run();
  return { cookie, farmId };
}
const app = createApp(() => NOW, (sides) => (sides === 100 ? 99 : 0)); // every cast is a Trout
const had = async (cookie: string) => (await json(await call(app, "GET", "/api/v1/me/fish", cookie))).had as string[];
const cast = async (cookie: string) => json(await call(app, "POST", "/api/v1/me/fishing/casts", cookie, { spotId: "lazy-lure-pond" }));
const caught = async (farmId: string) => (await env.DB.prepare("select item_id as id, caught from fish_catches where farm_id = ?").bind(farmId).all()).results;

describe("FISH-11: the numbers", () => {
  it("every fish has one, 001 to 105, and they never move", () => {
    expect([...FISHE_DEX].sort()).toEqual([...FISH].sort());
    expect(FISHE_DEX).toHaveLength(105);
    expect([numberText(FISHE_DEX[0]), numberText(FISHE_DEX[41]), fishNumber(FISHE_DEX[104])]).toEqual(["001", "042", 105]);
    // One from each set, as they were given out. Put new fish on the end.
    const numbers = (["trout", "raindrop-minnow", "sandcastle-goby", "maple-leaf-minnow", "snowflake-minnow", "aurora-ray"] as const).map(numberText);
    expect(numbers).toEqual(["001", "022", "043", "064", "085", "105"]);
  });
  it("set by set, 21 each, from Common to Mythic", () => {
    FISH_SET_IDS.forEach((set, i) => {
      const fish = FISHE_DEX.slice(i * 21, i * 21 + 21);
      expect(fish.every((id) => setOf(id) === set)).toBe(true);
      const ranks = fish.map((id) => RARITIES.indexOf(rarityOf(id)!));
      expect(ranks).toEqual([...ranks].sort((a, b) => a - b));
    });
  });
});

describe("FISH-10: what's in the Fishe-dex", () => {
  it("nothing at first; the first catch says so, the next doesn't; selling it changes nothing", async () => {
    const p = await player({ "fishing-pole": 1 });
    expect(await had(p.cookie)).toEqual([]);
    expect(await cast(p.cookie)).toMatchObject({ catch: { itemId: "trout" }, first: true });
    expect(await cast(p.cookie)).not.toHaveProperty("first");
    expect((await call(app, "POST", "/api/v1/me/gill/sales", p.cookie, { itemId: "trout", quantity: 2 })).status).toBe(200);
    expect(await had(p.cookie)).toEqual(["trout"]);
  });

  it("a miss is no first", async () => {
    const p = await player({ "fishing-pole": 1 });
    const answer = await json(await call(createApp(() => NOW, picks(0)), "POST", "/api/v1/me/fishing/casts", p.cookie, { spotId: "lazy-lure-pond" }));
    expect(answer.catch).toBeNull();
    expect(answer).not.toHaveProperty("first");
    expect(await had(p.cookie)).toEqual([]);
  });

  it("GUILD-9: one taken from a guild chest counts, and catching it later is no first; the count is only their own", async () => {
    const giver = await player({ gold: 1000, trout: 2, stone: 1 });
    const { guild } = await json(await call(app, "POST", "/api/v1/me/guilds", giver.cookie, { name: "Fish Pals" }));
    const p = await player({ "fishing-pole": 1 });
    await call(app, "POST", "/api/v1/me/guilds/joins", p.cookie, { code: guild.code });
    const move = async (who: { cookie: string }, way: string, itemId: string, quantity = 1) => json(await call(app, "POST", "/api/v1/me/guilds/chest", who.cookie, { guildId: guild.id, move: way, itemId, quantity }));
    expect(await move(giver, "put", "trout", 2)).not.toHaveProperty("newFish");
    await move(giver, "put", "stone");
    expect(await move(p, "take", "stone")).not.toHaveProperty("newFish");
    expect(await move(p, "take", "trout", 5)).toMatchObject({ error: { code: "not_enough" } });
    expect(await had(p.cookie)).toEqual([]);
    expect(await move(p, "take", "trout")).toMatchObject({ newFish: ["trout"] });
    expect(await move(p, "take", "trout")).not.toHaveProperty("newFish");
    expect(await caught(p.farmId)).toEqual([{ id: "trout", caught: 0 }]);
    expect(await cast(p.cookie)).not.toHaveProperty("first");
    expect(await caught(p.farmId)).toEqual([{ id: "trout", caught: 1 }]);
  });

  it("DOG-11: a dog's Trout counts, once however many come back", async () => {
    const p = await player({ "milk-pail": 1 });
    await env.DB.prepare("update characters set dog_beds = 1 where farm_id = ?").bind(p.farmId).run();
    for (const bed of [1, 2]) await env.DB.prepare("insert into dogs (id, farm_id, bed, name, coat, fed_day, created_at) values (?, ?, ?, 'Biscuit', 'blenheim', 4, 0)").bind(crypto.randomUUID(), p.farmId, bed).run();
    const send = (...dice: number[]) => call(createApp(() => NOW, picks(...dice)), "POST", "/api/v1/me/dogs/adventures", p.cookie, { all: true });
    const back = await json(await send(99, 2)); // a find, the third: Trout
    expect(back.adventures.map((a: { found: { itemId: string } }) => a.found.itemId)).toEqual(["trout", "trout"]);
    expect(back.newFish).toEqual(["trout"]);
    expect(await had(p.cookie)).toEqual(["trout"]);
  });

  it("one from an admin counts", async () => {
    const boss = await player();
    await env.DB.prepare("insert into admins (farm_id, created_at) values (?, 0)").bind(boss.farmId).run();
    const p = await player();
    const give = (itemId: string, change: number) => call(app, "POST", `/api/v1/admin/players/${p.farmId}/items`, boss.cookie, { itemId, change });
    expect((await give("aurora-ray", 1)).status).toBe(200);
    expect((await give("aurora-ray", -1)).status).toBe(200);
    expect(await had(p.cookie)).toEqual(["aurora-ray"]);
  });

  it("each player's own (BE-11), and gone with the farmer (ACCOUNT-13)", async () => {
    const [a, b] = [await player({ "fishing-pole": 1 }), await player()];
    await cast(a.cookie);
    expect([await had(a.cookie), await had(b.cookie)]).toEqual([["trout"], []]);
    expect((await call(app, "DELETE", "/api/v1/me", a.cookie)).status).toBe(204);
    expect(await caught(a.farmId)).toEqual([]);
  });

  it("the migration fills in what's in Bags and aquariums, and leaves counts alone", async () => {
    const p = await player({ trout: 3, "aurora-ray": 1, stone: 5 });
    await env.DB.prepare("insert into fish_catches (farm_id, item_id, caught) values (?, 'trout', 7)").bind(p.farmId).run();
    for (const id of ["a", "b"]) await env.DB.prepare("insert into aquarium_fish (id, farm_id, tank, item_id, added_at) values (?, ?, 1, 'lanternfin', 0)").bind(`${p.farmId}-${id}`, p.farmId).run();
    const { queries } = env.TEST_MIGRATIONS.find((m) => m.name.startsWith("0039"))!;
    for (const query of queries) await env.DB.prepare(query).run();
    expect((await caught(p.farmId)).sort((x, y) => String(x.id).localeCompare(String(y.id)))).toEqual([{ id: "aurora-ray", caught: 0 }, { id: "lanternfin", caught: 0 }, { id: "trout", caught: 7 }]);
  });
});
