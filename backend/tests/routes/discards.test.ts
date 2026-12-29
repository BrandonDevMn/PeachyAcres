import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { hashToken } from "../../src/auth/session";
import { createApp } from "../../src/index";
import { canThrowAway } from "../../src/shared/discards";
import { ITEMS } from "../../src/shared/items";
import { NOW, call, putInBattle, signedInFarm } from "../helpers/session";

// Covers docs/design/items.md ITEM-7 (server side).

const app = createApp(() => NOW, () => 0);
let players = 0;
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- answers are checked field by field
const json = async (res: Response) => (await res.json()) as Record<string, any>;

async function farmer(items: Record<string, number>) {
  const cookie = await signedInFarm();
  const farmId = (await env.DB.prepare("select farm_id from sessions where token_hash = ?").bind(await hashToken(cookie.split("=")[1]!)).first<{ farm_id: string }>())!.farm_id;
  await env.DB.prepare("insert into characters (farm_id, user_name, user_name_key, icon_id, created_at, energy, energy_max, health, health_max, day_count, energy_x10) values (?, ?, ?, 'fox', ?, 50, 100, 5, 10, 0, 1)")
    .bind(farmId, `Tosser ${++players}`, `tosser ${players}`, NOW)
    .run();
  for (const [id, n] of Object.entries(items)) await env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?, ?, ?)").bind(farmId, id, n).run();
  return { cookie, farmId, toss: (body: unknown) => call(app, "POST", "/api/v1/me/inventory/discards", cookie, body) };
}
const bag = async (farmId: string) =>
  Object.fromEntries((await env.DB.prepare("select item_id, quantity from inventory where farm_id = ?").bind(farmId).all<{ item_id: string; quantity: number }>()).results.map((r) => [r.item_id, r.quantity]));
const worn = (farmId: string, id: string, itemId: string, uses: number) => env.DB.prepare("insert into tools (id, farm_id, item_id, uses_left) values (?, ?, ?, ?)").bind(id, farmId, itemId, uses).run();
const pick = (farmId: string, itemId: string, toolId: string | null) => env.DB.prepare("insert into tool_picks (farm_id, kind, item_id, tool_id) values (?, 'axe', ?, ?)").bind(farmId, itemId, toolId).run();

describe("ITEM-7: what can be thrown away", () => {
  it("anything except Peachies, Medals and Trusty tools", () => {
    expect(["sand", "iron-ingot", "strawberry-seeds", "feed", "coffee", "necronium-sword", "bloomstone", "trout", "oak-wood", "bone", "milk"].filter((id) => !canThrowAway(id as never))).toEqual([]);
    expect(["gold", "gold-medal-3", "axe", "sword"].filter((id) => canThrowAway(id as never))).toEqual([]);
    expect(ITEMS.some((i) => canThrowAway(i.id))).toBe(true);
  });

  it("some, then the rest; nothing comes back", async () => {
    const { farmId, toss } = await farmer({ sand: 5, gold: 3 });
    const res = await toss({ itemId: "sand", quantity: 2 });
    expect(res.status).toBe(200);
    expect(await json(res)).toEqual({ itemId: "sand", quantity: 2, items: [{ itemId: "gold", quantity: 3 }, { itemId: "sand", quantity: 3 }] });
    expect((await toss({ itemId: "sand", quantity: 3 })).status).toBe(200);
    expect(await bag(farmId)).toEqual({ gold: 3 });
  });

  it("refuses more than there are, and two at once can't take the same ones", async () => {
    const { farmId, toss } = await farmer({ sand: 3 });
    const tooMany = await toss({ itemId: "sand", quantity: 4 });
    expect([tooMany.status, (await json(tooMany)).error.code]).toEqual([409, "not_enough"]);
    const both = await Promise.all([toss({ itemId: "sand", quantity: 2 }), toss({ itemId: "sand", quantity: 2 })]);
    expect(both.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await bag(farmId)).toEqual({ sand: 1 });
  });

  it.each([
    [{ itemId: "axe", quantity: 1 }],
    [{ itemId: "gold", quantity: 1 }],
    [{ itemId: "gold-medal-1", quantity: 1 }],
    [{ itemId: "nonsense", quantity: 1 }],
    [{ itemId: "sand", quantity: 0 }],
    [{ itemId: "sand", quantity: 1.5 }],
    [{ itemId: "sand" }],
    [{ itemId: "stone-axe", quantity: 2 }],
    [{ itemId: "stone-axe", quantity: 1, toolId: 7 }],
    [undefined],
  ])("400 for %o, and nothing goes", async (body) => {
    const { farmId, toss } = await farmer({ trout: 1, gold: 1, "gold-medal-1": 1, sand: 2, axe: 1, "stone-axe": 2 });
    expect((await toss(body)).status).toBe(400);
    expect(await bag(farmId)).toEqual({ trout: 1, gold: 1, "gold-medal-1": 1, sand: 2, axe: 1, "stone-axe": 2 });
  });

  it("not in a battle", async () => {
    const { farmId, toss } = await farmer({ sand: 1 });
    await putInBattle(farmId);
    const res = await toss({ itemId: "sand", quantity: 1 });
    expect([res.status, (await json(res)).error.code]).toEqual([409, "in_battle"]);
    expect(await bag(farmId)).toEqual({ sand: 1 });
  });
});

describe("ITEM-7: a tool", () => {
  it("the very one asked for goes; the one in use stays in use", async () => {
    const { farmId, toss } = await farmer({ "iron-axe": 3 });
    await worn(farmId, `w1-${farmId}`, "iron-axe", 9);
    await worn(farmId, `w2-${farmId}`, "iron-axe", 40);
    await pick(farmId, "iron-axe", `w2-${farmId}`);
    const { tools } = await json(await toss({ itemId: "iron-axe", quantity: 1, toolId: `w1-${farmId}` }));
    expect(tools.map((t: { usesLeft: number; inUse: boolean; count: number }) => [t.usesLeft, t.inUse, t.count])).toEqual([[40, true, 1], [expect.any(Number), false, 1]]);
    expect(await bag(farmId)).toEqual({ "iron-axe": 2 });
    // The same one again is gone.
    expect((await toss({ itemId: "iron-axe", quantity: 1, toolId: `w1-${farmId}` })).status).toBe(409);
    expect(await bag(farmId)).toEqual({ "iron-axe": 2 });
  });

  it("throwing away the one in use leaves nothing in use, picked or not", async () => {
    const { farmId, toss } = await farmer({ "stone-axe": 1, "iron-axe": 1 }); // no pick yet: the Iron one is in use (SKILL-13)
    const { tools } = await json(await toss({ itemId: "iron-axe", quantity: 1 }));
    expect(tools).toEqual([expect.objectContaining({ itemId: "stone-axe", inUse: false })]);
    await worn(farmId, `w-${farmId}`, "stone-axe", 5);
    await env.DB.prepare("update tool_picks set item_id = 'stone-axe', tool_id = ? where farm_id = ?").bind(`w-${farmId}`, farmId).run();
    expect((await json(await toss({ itemId: "stone-axe", quantity: 1, toolId: `w-${farmId}` }))).tools).toEqual([]);
    expect(await bag(farmId)).toEqual({});
    expect((await env.DB.prepare("select count(*) as n from tools where farm_id = ?").bind(farmId).first<{ n: number }>())!.n).toBe(0);
  });

  it("a new one of several leaves another like it in use; a worn one never goes in its place", async () => {
    const { farmId, toss } = await farmer({ "stone-axe": 3 });
    await worn(farmId, `w-${farmId}`, "stone-axe", 5);
    await pick(farmId, "stone-axe", null);
    expect((await json(await toss({ itemId: "stone-axe", quantity: 1 }))).tools).toContainEqual(expect.objectContaining({ id: null, inUse: true }));
    expect((await toss({ itemId: "stone-axe", quantity: 1, toolId: null })).status).toBe(200);
    expect((await toss({ itemId: "stone-axe", quantity: 1, toolId: null })).status).toBe(409);
    expect(await bag(farmId)).toEqual({ "stone-axe": 1 });
  });
});
