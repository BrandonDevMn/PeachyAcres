import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { hashToken } from "../../src/auth/session";
import { createApp } from "../../src/index";
import { NOW, call, signedInFarm } from "../helpers/session";

// Covers docs/design/account.md (log out, farmers, deleting one) and docs/tech/backend.md BE-25.

const app = createApp(() => NOW);
let made = 0;

const hashOf = (cookie: string) => hashToken(cookie.split("=")[1]!);
const farmIdOf = async (cookie: string) => (await env.DB.prepare("select farm_id from sessions where token_hash = ?").bind(await hashOf(cookie)).first<{ farm_id: string }>())?.farm_id;
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- answers are checked field by field
const json = async (res: Response) => (await res.json()) as Record<string, any>;
const character = async (cookie: string) => {
  const userName = `Many Farms ${++made}`;
  expect((await call(app, "POST", "/api/v1/me/character", cookie, { userName, iconId: "fox" })).status).toBe(201);
  return userName;
};
const farmers = async (cookie: string) => (await json(await call(app, "GET", "/api/v1/me/farmers", cookie))).farmers as { id: string; userName: string; current: boolean; farmName: string | null }[];
const passkeyOpens = async (id: string) => (await env.DB.prepare("select farm_id from passkeys where credential_id = ?").bind(id).first<{ farm_id: string }>())?.farm_id;

/** A signed-in passkey with one farmer. */
async function account() {
  const cookie = await signedInFarm();
  const first = (await farmIdOf(cookie))!;
  const name = await character(cookie);
  const passkey = `key-${first}`;
  await env.DB.prepare("insert into passkeys (credential_id, farm_id, public_key, sign_count, created_at) values (?, ?, 'pk', 0, 0)").bind(passkey, first).run();
  return { cookie, first, name, passkey };
}
/** Adds a farmer and plays them. */
async function another(cookie: string) {
  expect((await call(app, "POST", "/api/v1/me/farmers", cookie)).status).toBe(201);
  const name = await character(cookie);
  return { id: (await farmIdOf(cookie))!, name };
}

describe("ACCOUNT-18: log out", () => {
  it("ends this session only, clears the cookie and changes nothing on the farm", async () => {
    const { cookie, first } = await account();
    const other = crypto.randomUUID();
    await env.DB.prepare("insert into sessions (token_hash, farm_id, created_at, expires_at) values (?, ?, ?, ?)").bind(await hashToken(other), first, NOW, NOW + 1000).run();
    const before = await env.DB.prepare("select * from characters where farm_id = ?").bind(first).first();
    const res = await call(app, "DELETE", "/api/v1/me/session", cookie);
    expect(res.status).toBe(204);
    expect(res.headers.get("set-cookie")).toMatch(/pa_session=;.*Max-Age=0/);
    expect((await call(app, "GET", "/api/v1/me", cookie)).status).toBe(401);
    expect((await call(app, "GET", "/api/v1/me", `pa_session=${other}`)).status).toBe(200);
    expect(await env.DB.prepare("select * from characters where farm_id = ?").bind(first).first()).toEqual(before);
  });
});

describe("ACCOUNT-20, ACCOUNT-21: several farmers", () => {
  it("a new one starts empty, and each keeps their own things", async () => {
    const { cookie, first, name } = await account();
    await env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?, 'gold', 77)").bind(first).run();
    const made = await json(await call(app, "POST", "/api/v1/me/farmers", cookie));
    expect(made).toMatchObject({ max: 4, farmers: [{ id: first, current: false }] });
    expect(await json(await call(app, "GET", "/api/v1/me/character", cookie))).toEqual({ character: null });
    const second = await character(cookie);
    expect(await json(await call(app, "GET", "/api/v1/me/inventory", cookie))).toEqual({ items: [], tools: [] });
    expect((await farmers(cookie)).map((f) => [f.userName, f.current])).toEqual([[name, false], [second, true]]);
    const back = await json(await call(app, "POST", "/api/v1/me/farmers/switches", cookie, { farmerId: first }));
    expect(back.farmers.map((f: { current: boolean }) => f.current)).toEqual([true, false]);
    expect((await json(await call(app, "GET", "/api/v1/me/inventory", cookie))).items).toEqual([{ itemId: "gold", quantity: 77 }]);
  });

  it("one left before it has a character isn't listed, and New farmer carries on with it", async () => {
    const { cookie, first } = await account();
    await call(app, "POST", "/api/v1/me/farmers", cookie);
    const unfinished = await farmIdOf(cookie);
    expect(await farmers(cookie)).toHaveLength(1);
    await call(app, "POST", "/api/v1/me/farmers/switches", cookie, { farmerId: first });
    await call(app, "POST", "/api/v1/me/farmers", cookie);
    expect(await farmIdOf(cookie)).toBe(unfinished);
    expect((await call(app, "POST", "/api/v1/me/farmers", cookie)).status).toBe(201); // again, already on it
    expect(await farmIdOf(cookie)).toBe(unfinished);
  });

  it("BE-25: another passkey's farmer, an unknown one and bad input change nothing", async () => {
    const mine = await account();
    const other = await account();
    for (const farmerId of [other.first, "nope", 7, undefined]) expect((await call(app, "POST", "/api/v1/me/farmers/switches", mine.cookie, { farmerId })).status).toBe(404);
    expect((await call(app, "POST", "/api/v1/me/farmers/switches", mine.cookie, "nope")).status).toBe(400);
    expect(await farmIdOf(mine.cookie)).toBe(mine.first);
    expect((await farmers(mine.cookie)).map((f) => f.id)).toEqual([mine.first]);
  });
});

describe("ACCOUNT-19: the passkey opens the farmer last played", () => {
  it("follows a switch, and the farm left behind remembers when it was played (ADMIN-3)", async () => {
    const { cookie, first, passkey } = await account();
    const second = await another(cookie);
    expect(await passkeyOpens(passkey)).toBe(first); // a new farmer isn't it until switched to
    await call(app, "POST", "/api/v1/me/farmers/switches", cookie, { farmerId: first });
    await call(app, "POST", "/api/v1/me/farmers/switches", cookie, { farmerId: second.id });
    expect(await passkeyOpens(passkey)).toBe(second.id);
    expect(await env.DB.prepare("select last_played_at as t from farms where id = ?").bind(first).first()).toEqual({ t: NOW });
  });
});

describe("ACCOUNT-22: up to 4 farmers", () => {
  it("a fifth is refused", async () => {
    const { cookie } = await account();
    for (let i = 0; i < 3; i++) await another(cookie);
    expect(await farmers(cookie)).toHaveLength(4);
    const res = await call(app, "POST", "/api/v1/me/farmers", cookie);
    expect(res.status).toBe(409);
    expect(await json(res)).toEqual({ error: { code: "farmers_full", message: "You can have up to 4 farmers." } });
  });

  it("taps at once make one", async () => {
    const { cookie, first } = await account();
    await Promise.all([1, 2, 3].map(() => call(app, "POST", "/api/v1/me/farmers", cookie)));
    expect(await env.DB.prepare("select count(*) as n from farms where account_id = ?").bind(first).first()).toEqual({ n: 1 });
  });
});

describe("ACCOUNT-23: farmers share only the passkey", () => {
  it("two can be in the same guild and use its chest", async () => {
    const { cookie, first } = await account();
    await env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?, 'gold', 1000), (?, 'trout', 5)").bind(first, first).run();
    expect((await call(app, "POST", "/api/v1/me/guilds", cookie, { name: `Us ${made}` })).status).toBe(201);
    const { id, code } = (await env.DB.prepare("select id, code from guilds where master_farm_id = ?").bind(first).first<{ id: string; code: string }>())!;
    expect((await call(app, "POST", "/api/v1/me/guilds/chest", cookie, { guildId: id, move: "put", itemId: "trout", quantity: 5 })).status).toBe(200);
    await another(cookie);
    expect((await call(app, "POST", "/api/v1/me/guilds/joins", cookie, { code })).status).toBeLessThan(300);
    expect((await call(app, "POST", "/api/v1/me/guilds/chest", cookie, { guildId: id, move: "take", itemId: "trout", quantity: 5 })).status).toBe(200);
    expect((await json(await call(app, "GET", "/api/v1/me/inventory", cookie))).items).toContainEqual({ itemId: "trout", quantity: 5 });
  });

  it("admin rights stay with the farmer who has them", async () => {
    const { cookie, first } = await account();
    await env.DB.prepare("insert into admins (farm_id) values (?)").bind(first).run().catch(() => env.DB.prepare("insert into admins (farm_id, created_at) values (?, 0)").bind(first).run());
    expect(await json(await call(app, "GET", "/api/v1/me", cookie))).toEqual({ signedIn: true, admin: true });
    await another(cookie);
    expect(await json(await call(app, "GET", "/api/v1/me", cookie))).toEqual({ signedIn: true });
    expect((await call(app, "GET", "/api/v1/admin/players", cookie)).status).toBe(403);
  });
});

describe("ACCOUNT-13: deleting one farmer", () => {
  it("even the first: the others stay together, and the session and passkey move to the oldest left", async () => {
    const { cookie, first, passkey } = await account();
    const second = await another(cookie);
    const third = await another(cookie);
    await call(app, "POST", "/api/v1/me/farmers/switches", cookie, { farmerId: first });
    const res = await call(app, "DELETE", "/api/v1/me", cookie);
    expect(res.status).toBe(200);
    expect(await json(res)).toEqual({ farmersLeft: 2 });
    expect(await farmIdOf(cookie)).toBe(second.id);
    expect(await passkeyOpens(passkey)).toBe(second.id);
    expect((await farmers(cookie)).map((f) => f.id)).toEqual([second.id, third.id]);
    for (const [table, column] of [["farms", "id"], ["characters", "farm_id"]]) expect(await env.DB.prepare(`select count(*) as n from ${table} where ${column} = ?`).bind(first).first()).toEqual({ n: 0 });
    expect((await call(app, "POST", "/api/v1/me/farmers", cookie)).status).toBe(201); // room again, same account
    expect(await farmers(cookie)).toHaveLength(2);
  });

  it("the last one takes the passkey and any unfinished farmer with it", async () => {
    const { cookie, first, passkey } = await account();
    await call(app, "POST", "/api/v1/me/farmers", cookie);
    const unfinished = (await farmIdOf(cookie))!;
    await call(app, "POST", "/api/v1/me/farmers/switches", cookie, { farmerId: first });
    expect((await call(app, "DELETE", "/api/v1/me", cookie)).status).toBe(204);
    expect(await passkeyOpens(passkey)).toBeUndefined();
    for (const id of [first, unfinished]) expect(await env.DB.prepare("select count(*) as n from farms where id = ?").bind(id).first()).toEqual({ n: 0 });
    expect((await call(app, "GET", "/api/v1/me", cookie)).status).toBe(401);
  });
});
