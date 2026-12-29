import { DEFAULT_AVATAR } from "../../src/shared/avatar";
import type { Gift } from "../../src/shared/types";
import { toolInfo } from "../../src/shared/tools";
import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { hashToken } from "../../src/auth/session";
import { createApp } from "../../src/index";
import type { GuildView } from "../../src/shared/types";
import { NOW, call, signedInFarm } from "../helpers/session";

// Covers docs/design/guilds.md (server side).

let clock = NOW;
const app = createApp(() => (clock += 1)); // real random codes; each join a moment after the last
let made = 0;

type Player = { cookie: string; farmId: string; name: string };
const json = async (res: Response) => (await res.json()) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any -- answers are checked field by field

async function player(items: Record<string, number> = {}): Promise<Player> {
  const cookie = await signedInFarm();
  const name = `GuildGoose${100 + ++made}`;
  expect((await call(app, "POST", "/api/v1/me/character", cookie, { userName: name, iconId: "fox" })).status).toBe(201);
  const farmId = (await env.DB.prepare("select farm_id from sessions where token_hash = ?").bind(await hashToken(cookie.split("=")[1]!)).first<{ farm_id: string }>())!.farm_id;
  for (const [itemId, quantity] of Object.entries(items)) {
    await env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?, ?, ?)").bind(farmId, itemId, quantity).run();
  }
  return { cookie, farmId, name };
}
const post = (p: Player, path: string, body: unknown) => call(app, "POST", `/api/v1/me/guilds${path}`, p.cookie, body);
const get = (p: Player, path = "") => call(app, "GET", `/api/v1/me/guilds${path}`, p.cookie);
const hall = async (p: Player, id: string) => (await json(await get(p, `/hall?guild=${id}`))) as GuildView;

async function guildOf(...others: Player[]) {
  const master = await player({ gold: 1000 });
  const res = await post(master, "", { name: "Peach Pals" });
  expect(res.status).toBe(201);
  const { guild } = (await json(res)) as { guild: GuildView };
  for (const p of others) expect((await post(p, "/joins", { code: guild.code })).status).toBe(201);
  return { master, id: guild.id, code: guild.code! };
}
const bag = async (p: Player) =>
  Object.fromEntries((await env.DB.prepare("select item_id as i, quantity as q from inventory where farm_id = ?").bind(p.farmId).all<{ i: string; q: number }>()).results.map((r) => [r.i, r.q]));
const chest = async (id: string) =>
  Object.fromEntries((await env.DB.prepare("select item_id as i, quantity as q from guild_chest where guild_id = ?").bind(id).all<{ i: string; q: number }>()).results.map((r) => [r.i, r.q]));

describe("GUILD-1, GUILD-2: creating", () => {
  it("costs 1,000 Peachies and makes you its master; the shape is pinned", async () => {
    const p = await player({ gold: 1200 });
    expect(await json(await get(p))).toEqual({ guilds: [], createPrice: 1000 });
    const res = await post(p, "", { name: "  Peach   Pals " });
    expect(res.status).toBe(201);
    const { guild, items } = await json(res);
    expect(guild).toEqual({
      id: expect.any(String),
      name: "Peach Pals",
      master: true,
      members: [{ id: expect.any(String), userName: p.name, iconId: "fox", avatar: DEFAULT_AVATAR, armor: null, level: 1, master: true, you: true }],
      chest: [],
      chestTools: [],
      code: expect.stringMatching(/^[A-Z2-9]{4}-[A-Z2-9]{4}$/),
    });
    expect(items).toEqual([{ itemId: "gold", quantity: 200 }]);
    expect(JSON.stringify(guild)).not.toContain(p.farmId);
    expect((await json(await get(p))).guilds).toEqual([{ id: guild.id, name: "Peach Pals", members: 1, master: true }]);
  });

  it("too little Peachies, a bad name, no character: nothing is made or taken", async () => {
    const p = await player({ gold: 999 });
    expect((await json(await post(p, "", { name: "Peach Pals" }))).error.code).toBe("not_enough_gold");
    for (const name of ["ab", "x".repeat(21), "sh1t shit", "<b>hi</b>", 5]) expect((await json(await post(p, "", { name }))).error.code).toBe("invalid_name");
    expect((await call(app, "POST", "/api/v1/me/guilds", p.cookie, "{nope")).status).toBe(400);
    expect((await call(app, "POST", "/api/v1/me/guilds", await signedInFarm(), { name: "Peach Pals" })).status).toBe(404);
    expect([await bag(p), (await json(await get(p))).guilds]).toEqual([{ gold: 999 }, []]);
  });

  it("two taps at once with the Peachies for one make one", async () => {
    const p = await player({ gold: 1000 });
    const both = await Promise.all([post(p, "", { name: "Peach Pals" }), post(p, "", { name: "Peach Pals" })]);
    expect(both.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(await bag(p)).toEqual({});
  });
});

describe("GUILD-4, GUILD-5: joining with a code", () => {
  it("any case, with or without the dash; as many guilds as you like", async () => {
    const [a, b] = [await guildOf(), await guildOf()];
    const p = await player();
    const res = await post(p, "/joins", { code: a.code.toLowerCase().replace("-", " ") });
    expect(res.status).toBe(201);
    const view = (await json(res)) as GuildView;
    expect(view.members.map((m) => [m.userName, m.master, m.you])).toEqual([[a.master.name, true, false], [p.name, false, true]]);
    expect(view.code).toBeUndefined(); // the master's only
    await post(p, "/joins", { code: b.code });
    expect((await json(await get(p))).guilds.map((g: { id: string }) => g.id)).toEqual([a.id, b.id]);
  });

  it("a wrong code, one you're in already, a full guild", async () => {
    const p = await player();
    const { id, code } = await guildOf(p);
    for (const bad of ["ZZZZ-ZZZZ", "nope", 7]) {
      const res = await post(p, "/joins", { code: bad });
      expect([res.status, (await json(res)).error]).toEqual([404, { code: "no_guild", message: "No guild has that code." }]);
    }
    expect((await json(await post(p, "/joins", { code }))).error.code).toBe("already_member");
    const late = await player();
    const rows = Array.from({ length: 48 }, (_, i) => i);
    await env.DB.batch(rows.map((i) => env.DB.prepare("insert into farms (id, created_at) values (?, 0)").bind(`f${i}-${id}`)));
    await env.DB.batch(rows.map((i) => env.DB.prepare("insert into guild_members (id, guild_id, farm_id, joined_at) values (?, ?, ?, 0)").bind(`m${i}-${id}`, id, `f${i}-${id}`)));
    expect((await json(await post(late, "/joins", { code }))).error.code).toBe("guild_full");
    expect((await call(app, "POST", "/api/v1/me/guilds/joins", await signedInFarm(), { code })).status).toBe(404);
  });

  it("guessing is held to the smaller rate limit", async () => {
    const p = await player();
    const asked: string[] = [];
    const limiter = (name: string) => ({ limit: async () => (asked.push(name), { success: name !== "names" }) });
    const strict = createApp(() => NOW, undefined, () => ({ signIn: limiter("signIn"), player: limiter("player"), names: limiter("names") }));
    expect((await call(strict, "POST", "/api/v1/me/guilds/joins", p.cookie, { code: "ABCD-EFGH" })).status).toBe(429);
    expect(asked).toEqual(["player", "names"]);
  });
});

describe("BE-24, GUILD-3: only members see a guild", () => {
  it("everyone else gets 404 for everything, and changes nothing", async () => {
    const { master, id } = await guildOf();
    const p = await player({ trout: 2 });
    const member = (await hall(master, id)).members[0]!.id;
    for (const path of [`/hall?guild=${id}`, "/hall", `/profile?guild=${id}&member=${member}`]) expect((await get(p, path)).status).toBe(404);
    for (const [path, body] of [["/leaves", {}], ["/removals", { memberId: member }], ["/codes", {}], ["/chest", { move: "put", itemId: "trout", quantity: 1 }]] as const) {
      expect((await post(p, path, { guildId: id, ...body })).status).toBe(404);
    }
    expect([await bag(p), await chest(id)]).toEqual([{ trout: 2 }, {}]);
  });
});

describe("GUILD-6: the guild master", () => {
  it("removes a member, and the old code stops working", async () => {
    const [p, q] = [await player(), await player()];
    const { master, id, code } = await guildOf(p, q);
    const who = (await hall(master, id)).members.find((m) => m.userName === p.name)!.id;
    const after = (await json(await post(master, "/removals", { guildId: id, memberId: who }))) as GuildView;
    expect(after.members.map((m) => m.userName)).toEqual([master.name, q.name]);
    expect(after.code).not.toBe(code);
    expect((await get(p, `/hall?guild=${id}`)).status).toBe(404);
    expect((await json(await post(p, "/joins", { code }))).error.code).toBe("no_guild");
    expect((await post(p, "/joins", { code: after.code })).status).toBe(201);
  });

  it("changes the code whenever they like", async () => {
    const { master, id, code } = await guildOf();
    const after = (await json(await post(master, "/codes", { guildId: id }))) as GuildView;
    expect(after.code).not.toBe(code);
    expect((await hall(master, id)).code).toBe(after.code);
  });

  it("nobody else can, and a master can't remove themselves or a stranger", async () => {
    const p = await player();
    const { master, id, code } = await guildOf(p);
    const members = (await hall(p, id)).members;
    for (const [path, body] of [["/removals", { memberId: members[0]!.id }], ["/codes", {}]] as const) {
      const res = await post(p, path, { guildId: id, ...body });
      expect([res.status, (await json(res)).error.code]).toEqual([403, "not_master"]);
    }
    expect((await post(master, "/removals", { guildId: id, memberId: members[0]!.id })).status).toBe(400);
    expect((await post(master, "/removals", { guildId: id, memberId: "x" })).status).toBe(404);
    expect((await hall(master, id)).code).toBe(code);
  });
});

describe("GUILD-7: leaving", () => {
  it("a member leaves; the guild goes on", async () => {
    const p = await player();
    const { master, id } = await guildOf(p);
    expect(await json(await post(p, "/leaves", { guildId: id }))).toEqual({ guilds: [], createPrice: 1000 });
    expect((await hall(master, id)).members).toHaveLength(1);
  });

  it("the master leaves: the longest member takes over, with the code", async () => {
    const [p, q] = [await player(), await player()];
    const { master, id } = await guildOf(p, q);
    await post(master, "/leaves", { guildId: id });
    const view = await hall(p, id);
    expect([view.master, view.code !== undefined, view.members.map((m) => m.master)]).toEqual([true, true, [true, false]]);
    expect((await hall(q, id)).master).toBe(false);
  });

  it("the last one out closes it, chest and all; their other guilds stay", async () => {
    const { master, id } = await guildOf();
    const other = await guildOf(master);
    await env.DB.prepare("insert into guild_chest values (?, 'trout', 3)").bind(id).run();
    expect((await json(await post(master, "/leaves", { guildId: id }))).guilds.map((g: { id: string }) => g.id)).toEqual([other.id]);
    expect([await chest(id), await env.DB.prepare("select 1 from guilds where id = ?").bind(id).first()]).toEqual([{}, null]);
  });

  it("ACCOUNT-13: deleting everything leaves every guild the same way", async () => {
    const p = await player();
    const { master, id } = await guildOf(p);
    await env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?, 'gold', 1000)").bind(master.farmId).run();
    const solo = ((await json(await post(master, "", { name: "Just Me" }))) as { guild: GuildView }).guild.id;
    await env.DB.prepare("insert into guild_chest values (?, 'trout', 3)").bind(solo).run();
    expect((await call(app, "DELETE", "/api/v1/me", master.cookie)).status).toBe(204);
    expect((await hall(p, id)).members.map((m) => [m.userName, m.master])).toEqual([[p.name, true]]);
    expect(await env.DB.prepare("select 1 from guilds where id = ?").bind(solo).first()).toBeNull();
  });
});

describe("GUILD-8: a fellow member's profile", () => {
  it("their card, skills, farm and Bag; never their farm id; the shape is pinned", async () => {
    const p = await player({ gold: 12, "diamond-axe": 1 });
    expect((await call(app, "POST", "/api/v1/me/farm", p.cookie, { name: "Goose Farm", iconId: "cottage" })).status).toBe(201);
    const { master, id } = await guildOf(p);
    const who = (await hall(master, id)).members[1]!.id;
    const res = await get(master, `/profile?guild=${id}&member=${who}`);
    const text = await res.text();
    expect(text).not.toContain(p.farmId);
    expect(JSON.parse(text)).toEqual({
      you: false,
      userName: p.name, iconId: "fox", avatar: DEFAULT_AVATAR, armor: null, level: 1, dayCount: 0, plots: 1, barns: 0, cows: 0, coops: 0, chickens: 0, dogs: 0,
      farm: { name: "Goose Farm", iconId: "cottage" },
      skills: expect.arrayContaining([{ skill: "fishing", level: 1, xp: 0, xpToNext: 100, chance: 40 }]),
      items: [{ itemId: "gold", quantity: 12 }, { itemId: "diamond-axe", quantity: 1 }],
      aquarium: null,
    });
    await env.DB.batch([
      env.DB.prepare("insert into aquariums (farm_id, number, id, built_at) values (?1, 1, ?1, 0)").bind(p.farmId),
      env.DB.prepare("insert into aquarium_fish (id, farm_id, tank, item_id, added_at) values (?1, ?1, 1, 'aurora-ray', 0)").bind(p.farmId),
    ]);
    const tank = (await json(await get(master, `/profile?guild=${id}&member=${who}`))).aquarium;
    expect(tank).toMatchObject({ capacity: 10, fish: [{ itemId: "aurora-ray" }] });
    expect((await get(master, `/profile?guild=${id}&member=nobody`)).status).toBe(404);
    expect((await get(master, `/profile?guild=${id}`)).status).toBe(404);
    const you = (await hall(p, id)).members[0]!.id;
    expect((await json(await get(p, `/profile?guild=${id}&member=${you}`))).farm).toBeNull(); // no farm yet
  });
});

describe("GUILD-9: the chest", () => {
  const move = (p: Player, guildId: string, way: string, itemId: string, quantity: unknown) => post(p, "/chest", { guildId, move: way, itemId, quantity });

  it("one puts in, another takes out: Peachies and tools too, and a Medal from before still comes out", async () => {
    const p = await player({ gold: 30, trout: 5, "diamond-axe": 1 });
    const { master, id } = await guildOf(p);
    for (const [item, n] of [["gold", 30], ["trout", 2], ["diamond-axe", 1]] as const) expect((await move(p, id, "put", item, n)).status).toBe(200);
    await env.DB.prepare("insert into guild_chest values (?, 'gold-medal-2', 1)").bind(id).run();
    expect([await bag(p), await chest(id)]).toEqual([{ trout: 3 }, { gold: 30, trout: 2, "diamond-axe": 1, "gold-medal-2": 1 }]);
    const { guild, items } = await json(await move(master, id, "take", "diamond-axe", 1));
    expect(items).toEqual([{ itemId: "diamond-axe", quantity: 1 }]);
    expect(guild.chest).toEqual([{ itemId: "gold", quantity: 30 }, { itemId: "trout", quantity: 2 }, { itemId: "gold-medal-2", quantity: 1 }]);
    await move(master, id, "take", "gold", 10);
    await move(master, id, "take", "gold", 20);
    expect([await bag(master), (await chest(id)).gold]).toEqual([{ "diamond-axe": 1, gold: 30 }, undefined]);
    expect((await move(master, id, "take", "gold-medal-2", 1)).status).toBe(200);
    // GUILD-11: but it never goes back in.
    const no = { error: { code: "no_medals", message: "Medals can't be given away." } };
    expect(await json(await move(master, id, "put", "gold-medal-2", 1))).toEqual(no);
    expect((await bag(master))["gold-medal-2"]).toBe(1);
  });

  it("a used tool keeps its uses both ways, and you choose which one", async () => {
    const p = await player({ "stone-pickaxe": 2 });
    const { id } = await guildOf(p);
    await env.DB.prepare("insert into tools (id, farm_id, item_id, uses_left) values ('half', ?, 'stone-pickaxe', 75)").bind(p.farmId).run();
    expect((await post(p, "/chest", { guildId: id, move: "put", itemId: "stone-pickaxe", quantity: 1, toolId: "half" })).status).toBe(200);
    expect((await hall(p, id)).chestTools).toEqual([{ itemId: "stone-pickaxe", id: "half", usesLeft: 75, count: 1, inUse: false }]);
    expect([await bag(p), await chest(id)]).toEqual([{ "stone-pickaxe": 1 }, { "stone-pickaxe": 1 }]);
    // The one left is the new one, and the used one can't be put in twice.
    expect((await json(await post(p, "/chest", { guildId: id, move: "put", itemId: "stone-pickaxe", quantity: 1, toolId: "half" }))).error.code).toBe("not_enough");
    const back = await json(await post(p, "/chest", { guildId: id, move: "take", itemId: "stone-pickaxe", quantity: 1, toolId: "half" }));
    expect(back.tools.map((t: { usesLeft: number }) => t.usesLeft)).toEqual([75, 150]);
    expect(back.guild.chestTools).toEqual([]);
    expect([await bag(p), await chest(id)]).toEqual([{ "stone-pickaxe": 2 }, {}]);
  });

  it("the tool in use leaves nothing in use; a new one goes in as new; an old page's move finds one", async () => {
    const p = await player({ "stone-axe": 1, "iron-axe": 1 });
    const { id } = await guildOf(p);
    await env.DB.batch([
      env.DB.prepare("insert into tools (id, farm_id, item_id, uses_left) values ('mine', ?, 'iron-axe', 5)").bind(p.farmId),
      env.DB.prepare("insert into tool_picks (farm_id, kind, item_id, tool_id) values (?, 'axe', 'iron-axe', 'mine')").bind(p.farmId),
    ]);
    const put = await json(await move(p, id, "put", "iron-axe", 1));
    expect(put.guild.chestTools).toMatchObject([{ id: "mine", usesLeft: 5 }]);
    expect(put.tools).toEqual([{ itemId: "stone-axe", id: null, usesLeft: 150, count: 1, inUse: false }]);
    await post(p, "/chest", { guildId: id, move: "put", itemId: "stone-axe", quantity: 1, toolId: null });
    expect((await hall(p, id)).chestTools!.map((t) => [t.itemId, t.id, t.usesLeft])).toEqual([["iron-axe", "mine", 5], ["stone-axe", null, 150]]);
    // SKILL-13: the first one back is put in use.
    expect((await json(await move(p, id, "take", "iron-axe", 1))).tools).toMatchObject([{ id: "mine", inUse: true }]);
  });

  it("Trusty tools don't go in, and an old page moves one at a time", async () => {
    const p = await player({ axe: 1, "iron-axe": 3 });
    const { id } = await guildOf(p);
    await env.DB.prepare("insert into guild_chest values (?, 'axe', 3)").bind(id).run();
    expect(await json(await move(p, id, "put", "axe", 1))).toEqual({ error: { code: "no_wooden_tools", message: "Trusty tools can't go in the chest." } });
    expect((await json(await move(p, id, "take", "axe", 2))).error.code).toBe("bad_request");
    expect((await json(await post(p, "/chest", { guildId: id, move: "take", itemId: "axe", quantity: 1, toolId: 5 }))).error.code).toBe("bad_request");
    expect((await move(p, id, "take", "axe", 1)).status).toBe(200);
    expect([await bag(p), await chest(id)]).toEqual([{ axe: 2, "iron-axe": 3 }, { axe: 2 }]);
  });

  const many = (p: Player, guildId: string, way: string, itemId: string, quantity: number, usesLeft: unknown) => post(p, "/chest", { guildId, move: way, itemId, quantity, usesLeft });

  it("many with the same uses left move together, both ways", async () => {
    const p = await player({ "stone-watering-can": 10 });
    const { id } = await guildOf(p);
    const full = toolInfo("stone-watering-can")!.durability;
    // One in use, already with a row of its own, and two half used.
    await env.DB.batch([
      ...[["full", full], ["half-1", 75], ["half-2", 75]].map(([tool, uses]) => env.DB.prepare("insert into tools (id, farm_id, item_id, uses_left) values (?, ?, 'stone-watering-can', ?)").bind(tool, p.farmId, uses)),
      env.DB.prepare("insert into tool_picks (farm_id, kind, item_id, tool_id) values (?, 'watering-can', 'stone-watering-can', 'full')").bind(p.farmId),
    ]);
    // Eight have all their uses: seven go, and the one in use stays.
    const put = await json(await many(p, id, "put", "stone-watering-can", 7, full));
    expect(put.guild.chestTools).toEqual([{ itemId: "stone-watering-can", id: null, usesLeft: full, count: 7, inUse: false }]);
    expect(put.tools.map((t: { id: string; inUse: boolean }) => [t.id, t.inUse])).toEqual([["half-1", false], ["half-2", false], ["full", true]]);
    // Both half used ones keep their uses, there and back.
    expect((await json(await many(p, id, "put", "stone-watering-can", 2, 75))).guild.chestTools.map((t: { id: string; usesLeft: number }) => [t.id, t.usesLeft])).toEqual([["half-1", 75], ["half-2", 75], [null, full]]);
    expect((await many(p, id, "put", "stone-watering-can", 1, full)).status).toBe(200);
    expect([await bag(p), await chest(id)]).toEqual([{}, { "stone-watering-can": 10 }]);
    // Eight out again, the one with a row among them: SKILL-13 puts one in use.
    const back = await json(await many(p, id, "take", "stone-watering-can", 8, full));
    expect(back.tools.reduce((n: number, t: { count: number }) => n + t.count, 0)).toBe(8);
    expect(back.tools.filter((t: { inUse: boolean }) => t.inUse)).toHaveLength(1);
    expect(back.guild.chestTools.map((t: { usesLeft: number }) => t.usesLeft)).toEqual([75, 75]);
  });

  it("MAGIC-7: an enchanted tool goes in and comes out with its enchantment, and isn't taken for a plain one", async () => {
    const p = await player({ "iron-axe": 3 });
    const { id } = await guildOf(p);
    const full = toolInfo("iron-axe")!.durability;
    await env.DB.prepare("insert into tools (id, farm_id, item_id, uses_left, rune) values ('magic', ?, 'iron-axe', ?, 'efficiency-1')").bind(p.farmId, full).run();
    const some = (way: string, quantity: number, rune?: unknown) => post(p, "/chest", { guildId: id, move: way, itemId: "iron-axe", quantity, usesLeft: full, rune });
    // Two plain ones, not three; and only one with the rune.
    expect((await json(await some("put", 3, null))).error.code).toBe("not_enough");
    expect((await json(await some("put", 2, "efficiency-1"))).error.code).toBe("not_enough");
    expect((await json(await some("put", 1, "luck-9"))).error.code).toBe("bad_request");
    const put = await json(await some("put", 1, "efficiency-1"));
    expect(put.guild.chestTools).toEqual([{ itemId: "iron-axe", id: "magic", usesLeft: full, count: 1, inUse: false, rune: "efficiency-1" }]);
    expect(put.tools.some((t: { rune?: string }) => t.rune)).toBe(false);
    // A page that doesn't know about runes takes plain ones first.
    await some("put", 1);
    expect((await json(await some("take", 1))).guild.chestTools).toMatchObject([{ id: "magic", rune: "efficiency-1" }]);
    const back = await json(await some("take", 1, "efficiency-1"));
    expect(back.tools.find((t: { id: string }) => t.id === "magic")).toMatchObject({ rune: "efficiency-1", usesLeft: full });
    expect(await chest(id)).toEqual({});
  });

  it("SKILL-18: a used Unbreaking tool moves by the uses it shows, and keeps the part of one it has", async () => {
    const p = await player({ "iron-axe": 1 });
    const { id } = await guildOf(p);
    await env.DB.prepare("insert into tools (id, farm_id, item_id, uses_left, rune) values ('tough', ?, 'iron-axe', 6.25, 'unbreaking-1')").bind(p.farmId).run();
    const put = await json(await post(p, "/chest", { guildId: id, move: "put", itemId: "iron-axe", quantity: 1, usesLeft: 9, rune: "unbreaking-1" }));
    expect(put.guild.chestTools).toMatchObject([{ id: "tough", usesLeft: 9, rune: "unbreaking-1" }]);
    expect(await env.DB.prepare("select uses_left from guild_chest_tools where id = 'tough'").first()).toEqual({ uses_left: 6.25 });
  });

  it("more than have those uses left, or nonsense: refused, nothing moves", async () => {
    const p = await player({ "stone-axe": 3 });
    const { id } = await guildOf(p);
    await env.DB.prepare("insert into tools (id, farm_id, item_id, uses_left) values ('worn', ?, 'stone-axe', 9)").bind(p.farmId).run();
    for (const [n, uses, code] of [[3, 150, "not_enough"], [2, 9, "not_enough"], [1, 10, "not_enough"], [1, "9", "bad_request"], [1, 0, "bad_request"], [1, 1.5, "bad_request"]] as const) {
      expect((await json(await many(p, id, "put", "stone-axe", n, uses))).error.code).toBe(code);
    }
    expect([await bag(p), await chest(id)]).toEqual([{ "stone-axe": 3 }, {}]);
  });

  it("two members grabbing many at once never make tools", async () => {
    const two = [await player(), await player()];
    const { id } = await guildOf(...two);
    await env.DB.batch([
      env.DB.prepare("insert into guild_chest values (?, 'gold-axe', 6)").bind(id),
      ...[1, 2].map((i) => env.DB.prepare("insert into guild_chest_tools (id, guild_id, item_id, uses_left) values (?, ?, 'gold-axe', 300)").bind(`g${i}`, id)),
    ]);
    const got = await Promise.all(two.map((p) => many(p, id, "take", "gold-axe", 5, 300)));
    expect(got.map((r) => r.status).sort()).toEqual([200, 409]);
    const bags = await Promise.all(two.map(bag));
    expect([bags.reduce((n, b) => n + (b["gold-axe"] ?? 0), 0), await chest(id)]).toEqual([5, { "gold-axe": 1 }]);
  });

  it("two members grabbing the same used tool: one gets it", async () => {
    const two = [await player(), await player()];
    const { id } = await guildOf(...two);
    await env.DB.batch([
      env.DB.prepare("insert into guild_chest values (?, 'gold-axe', 2)").bind(id),
      env.DB.prepare("insert into guild_chest_tools (id, guild_id, item_id, uses_left) values ('want', ?, 'gold-axe', 9)").bind(id),
    ]);
    const got = await Promise.all(two.map((p) => post(p, "/chest", { guildId: id, move: "take", itemId: "gold-axe", quantity: 1, toolId: "want" })));
    expect(got.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await chest(id)).toEqual({ "gold-axe": 1 });
  });

  it("more than there is, or nonsense: refused, nothing moves", async () => {
    const p = await player({ trout: 2 });
    const { id } = await guildOf(p);
    for (const [way, item, n, code] of [
      ["put", "trout", 3, "not_enough"], ["take", "trout", 1, "not_enough"], ["put", "trout", 0, "bad_request"], ["put", "trout", 1.5, "bad_request"],
      ["put", "trout", 10_000, "bad_request"], ["put", "shield", 1, "bad_request"], ["steal", "trout", 1, "bad_request"],
    ] as const) {
      expect((await json(await move(p, id, way, item, n))).error.code).toBe(code);
    }
    expect([await bag(p), await chest(id)]).toEqual([{ trout: 2 }, {}]);
  });

  it("everyone grabbing at once never makes items", async () => {
    const others = [await player(), await player(), await player()];
    const { id } = await guildOf(...others);
    await env.DB.batch([env.DB.prepare("insert into guild_chest values (?, 'trout', 5)").bind(id), env.DB.prepare("insert into guild_chest values (?, 'iron-axe', 1)").bind(id)]);
    const fish = await Promise.all(others.map((p) => move(p, id, "take", "trout", 4)));
    expect(fish.map((r) => r.status).sort()).toEqual([200, 409, 409]);
    const axes = await Promise.all([others[0]!, others[0]!, others[1]!].map((p) => move(p, id, "take", "iron-axe", 1)));
    expect(axes.map((r) => r.status).sort()).toEqual([200, 409, 409]);
    expect(await chest(id)).toEqual({ trout: 1 });
    const [q] = others;
    await env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?, 'stone', 3)").bind(q!.farmId).run();
    const puts = await Promise.all([1, 2].map(() => move(q!, id, "put", "stone", 2)));
    expect(puts.map((r) => r.status).sort()).toEqual([200, 409]);
    expect([(await bag(q!)).stone, (await chest(id)).stone]).toEqual([1, 2]);
  });
});

describe("GUILD-10: gifts by mail", () => {
  const idOf = async (p: Player, guildId: string, name: string) => (await hall(p, guildId)).members.find((m) => m.userName === name)!.id;
  const giftsOf = async (p: Player) => (await json(await call(app, "GET", "/api/v1/me/mail", p.cookie))).gifts as Gift[];
  const take = (p: Player, giftId: unknown) => call(app, "POST", "/api/v1/me/mail/gifts", p.cookie, { giftId });
  async function pals(items: Record<string, number>) {
    const from = await player(items);
    const to = await player();
    const { id, master } = await guildOf(from, to);
    const memberId = await idOf(from, id, to.name);
    return { from, to, id, master, memberId, send: (itemId: string, quantity: number, more = {}) => post(from, "/gifts", { guildId: id, memberId, itemId, quantity, ...more }) };
  }

  it("leaves the sender's Bag, waits in the other's Mailbox, and Take puts it in their Bag, once", async () => {
    const { from, to, send } = await pals({ "iron-ingot": 7, trout: 1 });
    const sent = await send("iron-ingot", 5);
    expect(sent.status).toBe(201);
    expect((await json(sent)).items).toEqual(expect.arrayContaining([{ itemId: "iron-ingot", quantity: 2 }]));
    expect((await send("trout", 1)).status).toBe(201);
    const waiting = await giftsOf(to);
    expect(waiting).toEqual([{ id: expect.any(String), from: from.name, itemId: "trout", quantity: 1 }, { id: expect.any(String), from: from.name, itemId: "iron-ingot", quantity: 5 }]);
    expect(await bag(to)).toEqual({});
    expect(await giftsOf(from)).toEqual([]);
    const both = await Promise.all([0, 1].map(() => take(to, waiting[1]!.id)));
    expect(both.map((r) => r.status).sort()).toEqual([200, 404]);
    // FISH-10: a gift can be their first of a fish.
    const fish = await json(await take(to, waiting[0]!.id));
    expect(fish).toMatchObject({ letters: [], gifts: [], newFish: ["trout"] });
    expect(await bag(to)).toEqual({ "iron-ingot": 5, trout: 1 });
    expect(await bag(from)).toEqual({ "iron-ingot": 2 });
  });

  it("a used, enchanted tool keeps its uses and its rune, out of use on one side and picked on the other", async () => {
    const { from, to, send } = await pals({ "gold-axe": 2 });
    await env.DB.prepare("insert into tools (id, farm_id, item_id, uses_left, rune) values ('gift-axe', ?, 'gold-axe', 6.25, 'unbreaking-1')").bind(from.farmId).run();
    await env.DB.prepare("insert into tool_picks (farm_id, kind, item_id, tool_id) values (?, 'axe', 'gold-axe', 'gift-axe')").bind(from.farmId).run();
    const sent = await json(await send("gold-axe", 1, { usesLeft: 9, rune: "unbreaking-1" }));
    expect(sent.tools).toEqual([{ itemId: "gold-axe", id: null, usesLeft: 300, count: 1, inUse: false }]);
    const [gift] = await giftsOf(to);
    expect(gift).toEqual({ id: expect.any(String), from: from.name, itemId: "gold-axe", quantity: 1, usesLeft: 9, rune: "unbreaking-1" });
    expect((await json(await take(to, gift!.id))).tools).toEqual([{ itemId: "gold-axe", id: "gift-axe", usesLeft: 9, count: 1, inUse: true, rune: "unbreaking-1" }]);
    expect(await env.DB.prepare("select uses_left from tools where id = 'gift-axe'").first()).toEqual({ uses_left: 6.25 });
    // A new one has no row, and says a new one's uses.
    expect((await send("gold-axe", 1, { usesLeft: 300, rune: null })).status).toBe(201);
    expect(await giftsOf(to)).toMatchObject([{ itemId: "gold-axe", usesLeft: 300 }]);
    expect(await bag(from)).toEqual({});
  });

  it("two at once never make items; more than there is, Trusty tools, Medals (GUILD-11), yourself and strangers are refused", async () => {
    const { from, to, id, send } = await pals({ stone: 5, pickaxe: 1, "gold-medal-1": 1 });
    const both = await Promise.all([0, 1].map(() => send("stone", 4)));
    expect(both.map((r) => r.status).sort()).toEqual([201, 409]);
    const error = async (res: Response | Promise<Response>) => (await json(await res)).error;
    expect(await error(send("stone", 2))).toEqual({ code: "not_enough", message: "You don't have that many." });
    expect(await error(send("pickaxe", 1, { usesLeft: 100, rune: null }))).toEqual({ code: "no_wooden_tools", message: "Trusty tools can't be sent." });
    expect(await error(send("gold-medal-1", 1))).toEqual({ code: "no_medals", message: "Medals can't be given away." });
    for (const [item, n] of [["nope", 1], ["stone", 0], ["stone", 1.5]] as const) expect((await error(send(item, n))).code).toBe("bad_request");
    expect((await error(post(from, "/gifts", { guildId: id, memberId: await idOf(from, id, from.name), itemId: "stone", quantity: 1 }))).code).toBe("bad_request");
    expect((await error(post(from, "/gifts", { guildId: id, memberId: "nobody", itemId: "stone", quantity: 1 }))).code).toBe("not_found");
    const stranger = await player({ stone: 1 });
    expect((await error(post(stranger, "/gifts", { guildId: id, memberId: await idOf(from, id, to.name), itemId: "stone", quantity: 1 }))).code).toBe("not_found");
    const [gift] = await giftsOf(to);
    expect((await take(stranger, gift!.id)).status).toBe(404);
    expect((await take(to, 5)).status).toBe(400);
    expect([await bag(from), await bag(stranger)]).toEqual([{ stone: 1, pickaxe: 1, "gold-medal-1": 1 }, { stone: 1 }]);
  });

  it("one already sent still arrives after the sender leaves; deleting an account clears its Mailbox", async () => {
    const { from, to, id, send } = await pals({ stone: 2 });
    await send("stone", 1);
    expect((await post(from, "/leaves", { guildId: id })).status).toBe(200);
    expect(await giftsOf(to)).toHaveLength(1);
    expect((await send("stone", 1)).status).toBe(404);
    expect((await call(app, "DELETE", "/api/v1/me", to.cookie)).status).toBe(204);
    expect(await env.DB.prepare("select count(*) as n from gifts where farm_id = ?").bind(to.farmId).first()).toEqual({ n: 0 });
  });
});
