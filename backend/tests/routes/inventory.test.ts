import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { createApp } from "../../src/index";
import { NOW, call, signedInFarm } from "../helpers/session";

// Covers docs/design/items.md (server side).

const app = createApp(() => NOW);

async function farmIdOf(cookie: string) {
  const res = await call(app, "GET", "/api/v1/me/character", cookie);
  expect(res.status).toBe(200);
  const token = cookie.replace("pa_session=", "");
  const { hashToken } = await import("../../src/auth/session");
  const row = await env.DB.prepare("select farm_id from sessions where token_hash = ?").bind(await hashToken(token)).first<{ farm_id: string }>();
  return row!.farm_id;
}

describe("ITEM-3: starting items", () => {
  it("a new character's farm starts empty", async () => {
    const cookie = await signedInFarm();
    expect(await (await call(app, "GET", "/api/v1/me/inventory", cookie)).json()).toEqual({ items: [], tools: [] });
    expect((await call(app, "POST", "/api/v1/me/character", cookie, { userName: "SunnyPeach42", iconId: "fox" })).status).toBe(201);
    expect(await (await call(app, "GET", "/api/v1/me/inventory", cookie)).json()).toEqual({ items: [], tools: [] });
  });
});

describe("ITEM-3: no items without a character, and only once", () => {
  it("a rejected save gives nothing", async () => {
    const cookie = await signedInFarm();
    expect((await call(app, "POST", "/api/v1/me/character", cookie, { userName: "No", iconId: "fox" })).status).toBe(400); // docs/design/player.md: too short
    expect(await (await call(app, "GET", "/api/v1/me/inventory", cookie)).json()).toEqual({ items: [], tools: [] });
  });

  it("a name taken by someone else gives nothing", async () => {
    await call(app, "POST", "/api/v1/me/character", await signedInFarm(), { userName: "CozyOtter7", iconId: "fox" });
    const cookie = await signedInFarm();
    expect((await call(app, "POST", "/api/v1/me/character", cookie, { userName: "CozyOtter7", iconId: "frog" })).status).toBe(409);
    expect(await (await call(app, "GET", "/api/v1/me/inventory", cookie)).json()).toEqual({ items: [], tools: [] });
  });

  it("a second save gives no more items", async () => {
    const cookie = await signedInFarm();
    await call(app, "POST", "/api/v1/me/character", cookie, { userName: "TidyTulip5", iconId: "fox" });
    await call(app, "POST", "/api/v1/me/character", cookie, { userName: "TidyTulip6", iconId: "fox" });
    const farmId = await farmIdOf(cookie);
    const rows = await env.DB.prepare("select item_id, quantity from inventory where farm_id = ? order by item_id").bind(farmId).all();
    expect(rows.results).toEqual([]); // docs/design/town.md: nothing to give twice
  });
});

describe("ITEM-4: reading the inventory", () => {
  it("needs a session", async () => {
    expect((await call(app, "GET", "/api/v1/me/inventory")).status).toBe(401);
  });

  it("returns only this farm's items, in list order", async () => {
    const mine = await signedInFarm();
    const other = await signedInFarm();
    await call(app, "POST", "/api/v1/me/character", other, { userName: "JollyRobin12", iconId: "fox" });
    const farmId = await farmIdOf(mine);
    await env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?, 'fishing-pole', 2), (?, 'gold', 3)")
      .bind(farmId, farmId)
      .run();
    expect(await (await call(app, "GET", "/api/v1/me/inventory", mine)).json()).toEqual({
      items: [
        { itemId: "gold", quantity: 3 },
        { itemId: "fishing-pole", quantity: 2 },
      ],
      // SKILL-13: the tools one by one; with no pick yet, the best is in use.
      tools: [
        { itemId: "fishing-pole", id: null, usesLeft: 100, count: 1, inUse: true },
        { itemId: "fishing-pole", id: null, usesLeft: 100, count: 1, inUse: false },
      ],
    });
  });
});

describe("ITEM-2: the inventory table", () => {
  it("has the spec's columns and refuses a quantity below 1", async () => {
    const cols = (await env.DB.prepare("select name from pragma_table_info('inventory') order by cid").all<{ name: string }>()).results;
    expect(cols.map((c) => c.name)).toEqual(["farm_id", "item_id", "quantity"]);
    const farmId = await farmIdOf(await signedInFarm());
    await expect(env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?, 'gold', 0)").bind(farmId).run()).rejects.toThrow();
  });
});
