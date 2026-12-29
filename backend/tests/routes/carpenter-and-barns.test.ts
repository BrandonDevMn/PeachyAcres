import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { hashToken } from "../../src/auth/session";
import { createApp } from "../../src/index";
import { NOW, call, signedInFarm } from "../helpers/session";

// Covers docs/design/animals.md (server side).

const app = createApp(() => NOW);
let builders = 0;

async function builder(items: Record<string, number> = {}) {
  const cookie = await signedInFarm();
  const farmId = (await env.DB.prepare("select farm_id from sessions where token_hash = ?").bind(await hashToken(cookie.split("=")[1]!)).first<{ farm_id: string }>())!.farm_id;
  await env.DB.prepare("insert into characters (farm_id, user_name, user_name_key, icon_id, created_at) values (?, ?, ?, 'fox', ?)")
    .bind(farmId, `Builder ${++builders}`, `builder ${builders}`, NOW)
    .run();
  for (const [itemId, quantity] of Object.entries(items)) {
    await env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?, ?, ?)").bind(farmId, itemId, quantity).run();
  }
  return { cookie, farmId };
}

const json = async (res: Response) => (await res.json()) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any -- answers are checked field by field
const build = (cookie: string, barn: unknown) => call(app, "POST", "/api/v1/me/barns", cookie, { barn });
const bag = async (farmId: string) => {
  const { results } = await env.DB.prepare("select item_id, quantity from inventory where farm_id = ? order by item_id").bind(farmId).all<{ item_id: string; quantity: number }>();
  return Object.fromEntries(results.map((r) => [r.item_id, r.quantity]));
};
const ENOUGH = { "wood-planks": 200, stone: 150, gold: 170, trout: 2 };

describe("ANIMAL-1, ANIMAL-2: barns", () => {
  it("everyone starts with none; the shape is pinned", async () => {
    const { cookie } = await builder();
    const res = await call(app, "GET", "/api/v1/me/barns", cookie);
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(await res.json()).toEqual({ barns: [], nextCost: { "wood-planks": 150, stone: 150, gold: 150 } });
  });

  it("building takes all three and adds the barn; the next costs double", async () => {
    const { cookie, farmId } = await builder(ENOUGH);
    const res = await build(cookie, 1);
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({
      barns: [{ barn: 1, stalls: [null, null, null, null], trough: 0 }],
      nextCost: { "wood-planks": 300, stone: 300, gold: 300 },
      items: [
        { itemId: "gold", quantity: 20 },
        { itemId: "trout", quantity: 2 },
        { itemId: "wood-planks", quantity: 50 },
      ],
    });
    expect(await bag(farmId)).toEqual({ gold: 20, "wood-planks": 50, trout: 2 });
    expect((await json(await call(app, "GET", "/api/v1/me/barns", cookie))).barns).toHaveLength(1);
  });

  it("short of anything: 409 says what's missing, nothing changes", async () => {
    const { cookie, farmId } = await builder({ "wood-planks": 150, stone: 110 });
    const res = await build(cookie, 1);
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: { code: "not_enough", message: "You need 40 more Stone, 150 more Peachies." } });
    expect(await bag(farmId)).toEqual({ "wood-planks": 150, stone: 110 });
  });

  it("a barn you have is 409; skipping ahead or a bad body is 400; no character is 404", async () => {
    const { cookie } = await builder({ "wood-planks": 150, stone: 150, gold: 150 });
    expect((await build(cookie, 2)).status).toBe(400);
    expect((await build(cookie, 0)).status).toBe(400);
    expect((await build(cookie, "1")).status).toBe(400);
    expect((await call(app, "POST", "/api/v1/me/barns", cookie, "nope")).status).toBe(400);
    expect((await build(cookie, 1)).status).toBe(201);
    const again = await build(cookie, 1);
    expect(again.status).toBe(409);
    expect(await again.json()).toEqual({ error: { code: "already_have", message: "You already have Barn 1." } });
    const nobody = await signedInFarm();
    expect((await call(app, "GET", "/api/v1/me/barns", nobody)).status).toBe(404);
    expect((await build(nobody, 1)).status).toBe(404);
  });

  it("two taps at once build one barn and charge once", async () => {
    const { cookie, farmId } = await builder({ "wood-planks": 300, stone: 300, gold: 300 });
    const answers = await Promise.all([build(cookie, 1), build(cookie, 1), build(cookie, 1)]);
    expect(answers.map((r) => r.status).sort()).toEqual([201, 409, 409]);
    expect(await bag(farmId)).toEqual({ gold: 150, "wood-planks": 150, stone: 150 });
  });
});
