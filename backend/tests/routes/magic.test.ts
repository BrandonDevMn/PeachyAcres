import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { hashToken } from "../../src/auth/session";
import { createApp } from "../../src/index";
import { balance } from "../../src/shared/balance";
import { NOW, call, signedInFarm } from "../helpers/session";

import { RUNES, enchanted, runeFits, runeKind, runeOf } from "../../src/shared/magic";
import { TOOL_KINDS, toolInfo, toolsOf } from "../../src/shared/tools";

// Covers docs/design/magic.md (server side).

const app = createApp(() => NOW, () => 0);
let players = 0;
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- answers are checked field by field
const json = async (res: Response) => (await res.json()) as Record<string, any>;

async function farmer(items: Record<string, number>, { energy = 500, health = 5 } = {}) {
  const cookie = await signedInFarm();
  const farmId = (await env.DB.prepare("select farm_id from sessions where token_hash = ?").bind(await hashToken(cookie.split("=")[1]!)).first<{ farm_id: string }>())!.farm_id;
  await env.DB.prepare("insert into characters (farm_id, user_name, user_name_key, icon_id, created_at, energy, energy_max, health, health_max, day_count, energy_x10) values (?, ?, ?, 'fox', ?, ?, 1000, ?, 10, 0, 1)")
    .bind(farmId, `Wizard ${++players}`, `wizard ${players}`, NOW, energy, health)
    .run();
  for (const [id, n] of Object.entries(items)) await env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?, ?, ?)").bind(farmId, id, n).run();
  return { cookie, farmId };
}
async function bag(farmId: string) {
  const { results } = await env.DB.prepare("select item_id, quantity from inventory where farm_id = ?").bind(farmId).all<{ item_id: string; quantity: number }>();
  return Object.fromEntries(results.map((r) => [r.item_id, r.quantity]));
}
const statsOf = (farmId: string) => env.DB.prepare("select energy, health from characters where farm_id = ?").bind(farmId).first<{ energy: number; health: number }>();

const TABLE = "/api/v1/me/magic-table";
const M = balance.magic;
const axe = toolInfo("iron-axe")!;
const enchant = (cookie: string, toolId: unknown = null, more: object = {}) => call(app, "POST", `${TABLE}/enchantments`, cookie, { rune: "efficiency-1", itemId: "iron-axe", toolId, ...more });
async function mage(items: Record<string, number>, stats?: { energy?: number }) {
  const p = await farmer(items, stats);
  await env.DB.prepare("insert into magic_tables (farm_id, id, built_at) values (?1, ?1, 0)").bind(p.farmId).run();
  return p;
}
const used = (farmId: string, id: string, uses: number, rune: string | null = null) => env.DB.prepare("insert into tools (id, farm_id, item_id, uses_left, rune) values (?, ?, 'iron-axe', ?, ?)").bind(id, farmId, uses, rune).run();

describe("MAGIC-1: the wizard sells one magic table", () => {
  it("for Oak Wood, Paper and Peachies, once", async () => {
    expect(M.cost).toEqual({ "oak-wood": 25, paper: 5, gold: 500 });
    const { cookie, farmId } = await farmer({ "oak-wood": 50, paper: 10, gold: 1000 });
    expect(await json(await call(app, "GET", TABLE, cookie))).toEqual({ built: false, cost: M.cost, recipes: [{ itemId: "firebolt-scroll", needs: { paper: 1, coal: 1 }, energy: 100 }] });
    const answers = await Promise.all([0, 1].map(() => call(app, "POST", TABLE, cookie)));
    expect(answers.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(await bag(farmId)).toEqual({ "oak-wood": 25, paper: 5, gold: 500 });
  });
});

describe("MAGIC-2: a Firebolt scroll", () => {
  it("takes a Paper, a Coal and 100 energy, at a magic table", async () => {
    const { cookie, farmId } = await mage({ paper: 1, coal: 1 });
    const made = await json(await call(app, "POST", `${TABLE}/crafts`, cookie, { itemId: "firebolt-scroll" }));
    expect(made.stats.energy.current).toBe(400);
    expect(await bag(farmId)).toEqual({ "firebolt-scroll": 1 });
    const none = await farmer({ paper: 1, coal: 1 });
    expect((await json(await call(app, "POST", `${TABLE}/crafts`, none.cookie, { itemId: "firebolt-scroll" }))).error).toEqual({ code: "no_magic_table", message: "You need a magic table. Brewce Charmwell sells them." });
  });
});

describe("MAGIC-3, MAGIC-4: enchanting", () => {
  it("nine runes, in three kinds", () => {
    const of = (kind: string, key: "energyOff" | "luck" | "wearOff") => RUNES.filter((r) => runeKind(r) === kind).map((r) => M.runes[r][key]);
    expect(RUNES).toHaveLength(9);
    expect([of("efficiency", "energyOff"), of("luck", "luck"), of("unbreaking", "wearOff")]).toEqual([[25, 35, 50], [5, 10, 15], [25, 50, 75]]);
    expect([runeOf("efficiency-1"), runeOf("coal")]).toEqual(["efficiency-1", null]);
  });

  it("Efficiency takes its share off the energy, rounded down, and never makes a use free", () => {
    expect(enchanted("iron-axe", "efficiency-1")).toEqual({ ...axe, energyPerGo: 37 });
    expect((["efficiency-1", "efficiency-2", "efficiency-3"] as const).map((r) => enchanted("iron-axe", r)!.energyPerGo)).toEqual([37, 32, 25]);
    expect(enchanted("necronium-watering-can", "efficiency-3")!.energyPerGo).toBe(1);
    for (const rune of RUNES) for (const kind of TOOL_KINDS) for (const t of toolsOf(kind)) if (kind !== "armor") expect(enchanted(t.itemId, rune)!.energyPerGo).toBeGreaterThanOrEqual(M.leastEnergy);
    expect([enchanted("iron-axe"), enchanted("stone", "efficiency-1")]).toEqual([axe, null]);
  });

  it("Luck adds to a tool's chance, and to a Sword's chance to hit", () => {
    expect(enchanted("iron-axe", "luck-3")).toEqual({ ...axe, bonus: 30 });
    expect(enchanted("iron-sword", "luck-2")).toEqual({ ...toolInfo("iron-sword")!, attackBonus: 25 });
  });

  it("SKILL-18: Unbreaking makes a use take less, so it lasts longer", () => {
    expect((["unbreaking-1", "unbreaking-2", "unbreaking-3"] as const).map((r) => [enchanted("iron-axe", r)!.wear, enchanted("iron-axe", r)!.durability])).toEqual([[0.75, 334], [0.5, 500], [0.25, 1000]]);
  });

  it("any rune goes on any tool of any tier, but armor only takes Unbreaking", () => {
    for (const rune of RUNES) for (const kind of TOOL_KINDS) for (const t of toolsOf(kind)) expect(runeFits(rune, t.itemId)).toBe(kind !== "armor" || runeKind(rune) === "unbreaking");
    expect([runeFits("luck-1", "coal"), runeFits("luck-1", 5)]).toEqual([false, false]);
  });

  it("SKILL-17: a new axe: one of them, still in use, and a go in the woods costs 37", async () => {
    const { cookie, farmId } = await mage({ "iron-axe": 2, "efficiency-1": 1 });
    const answer = await json(await enchant(cookie));
    expect(answer).toMatchObject({ itemId: "iron-axe", rune: "efficiency-1" });
    expect(answer.stats.energy.current).toBe(400);
    expect(answer.items).toEqual([{ itemId: "iron-axe", quantity: 2 }]);
    expect(answer.tools).toEqual([
      { itemId: "iron-axe", id: expect.any(String), usesLeft: axe.durability, count: 1, inUse: true, rune: "efficiency-1" },
      { itemId: "iron-axe", id: null, usesLeft: axe.durability, count: 1, inUse: false },
    ]);
    const go = await call(app, "POST", "/api/v1/me/foraging/forages", cookie, { woodlandId: "blossomwood-grove" });
    expect(go.status).toBe(200);
    expect((await statsOf(farmId))!.energy).toBe(363);
    expect((await json(go)).tools[0]).toMatchObject({ usesLeft: axe.durability - 1, rune: "efficiency-1" });
  });

  it("a new axe the player picked stays picked", async () => {
    const { cookie, farmId } = await mage({ "iron-axe": 1, "gold-axe": 1, "efficiency-1": 1 });
    await env.DB.prepare("insert into tool_picks (farm_id, kind, item_id, tool_id) values (?, 'axe', 'iron-axe', null)").bind(farmId).run();
    expect((await json(await enchant(cookie))).tools.find((t: { inUse: boolean }) => t.inUse)).toMatchObject({ itemId: "iron-axe", rune: "efficiency-1" });
  });

  it("a used axe keeps its uses; the same one can't be done twice; two taps at once use one rune", async () => {
    const { cookie, farmId } = await mage({ "iron-axe": 2, "efficiency-1": 3 });
    await used(farmId, `${farmId}-old`, 7);
    const answers = await Promise.all([0, 1].map(() => enchant(cookie, `${farmId}-old`)));
    expect(answers.map((r) => r.status).sort()).toEqual([200, 409]);
    expect((await json(await enchant(cookie, `${farmId}-old`))).error).toEqual({ code: "already_have", message: "That Iron Axe is already enchanted." });
    expect(await bag(farmId)).toEqual({ "iron-axe": 2, "efficiency-1": 2 });
    expect((await statsOf(farmId))!.energy).toBe(400);
    expect(await env.DB.prepare("select uses_left, rune from tools where farm_id = ?").bind(farmId).first()).toEqual({ uses_left: 7, rune: "efficiency-1" });
  });

  it("refusals change nothing", async () => {
    const { cookie, farmId } = await mage({ "iron-axe": 1, "gold-axe": 1 }, { energy: 99 });
    const error = async (...a: Parameters<typeof enchant>) => (await json(await enchant(...a))).error;
    expect(await error(cookie)).toEqual({ code: "not_enough", message: "You need 1 more Efficiency 1 Rune." });
    await env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?, 'efficiency-1', 1)").bind(farmId).run();
    expect(await error(cookie)).toEqual({ code: "too_tired", message: "You need 100 energy to enchant." });
    expect((await error(cookie, null, { itemId: "iron-armor" })).message).toBe("That rune doesn't go on that tool.");
    for (const more of [{ rune: "coal" }, { itemId: "coal" }, { toolId: 5 }]) expect((await error(cookie, null, more)).code).toBe("bad_request");
    expect((await error(cookie, "someone-elses")).code).toBe("not_found");
    expect(await bag(farmId)).toEqual({ "iron-axe": 1, "gold-axe": 1, "efficiency-1": 1 });
    const none = await farmer({ "iron-axe": 1, "efficiency-1": 1 });
    expect((await error(none.cookie)).code).toBe("no_magic_table");
  });
});

describe("SKILL-18, MAGIC-8: Unbreaking in use", () => {
  const forage = (cookie: string) => call(app, "POST", "/api/v1/me/foraging/forages", cookie, { woodlandId: "blossomwood-grove" });

  it("on a used axe its uses left go further at once, and each go takes one of those", async () => {
    const { cookie, farmId } = await mage({ "iron-axe": 1, "unbreaking-3": 1 });
    await used(farmId, `${farmId}-old`, 7);
    expect((await json(await enchant(cookie, `${farmId}-old`, { rune: "unbreaking-3" }))).tools).toMatchObject([{ usesLeft: 28, rune: "unbreaking-3" }]);
    expect((await json(await forage(cookie))).tools).toMatchObject([{ usesLeft: 27 }]);
    expect(await env.DB.prepare("select uses_left from tools where farm_id = ?").bind(farmId).first()).toEqual({ uses_left: 6.75 });
  });

  it("the last use takes what's left, then it breaks: two uses' worth at three quarters is three goes", async () => {
    const { cookie, farmId } = await mage({ "iron-axe": 1 });
    await used(farmId, `${farmId}-last`, 2, "unbreaking-1");
    const left: unknown[] = [];
    for (let i = 0; i < 3; i++) left.push((await json(await forage(cookie))).tools[0]?.usesLeft);
    expect(left).toEqual([2, 1, undefined]);
    expect((await bag(farmId))["iron-axe"]).toBeUndefined();
  });

  it("Luck finds with a roll that a plain Iron Axe misses on", async () => {
    // 54 + level 1 + Iron's 15 is 70%, so 31 and up finds; with Luck 3 it's 85%, 16 and up. This rolls 21.
    const twentyOne = createApp(() => NOW, (n) => Math.min(20, n - 1));
    const go = async (rune: string | null) => {
      const { cookie, farmId } = await mage({ "iron-axe": 1 });
      await used(farmId, `${farmId}-axe`, 100, rune);
      await call(twentyOne, "POST", "/api/v1/me/foraging/forages", cookie, { woodlandId: "blossomwood-grove" });
      return Object.keys(await bag(farmId)).filter((id) => id !== "iron-axe").length;
    };
    expect(await go(null)).toBe(0);
    expect(await go("luck-3")).toBeGreaterThan(0);
  });
});

describe("MAGIC-5: when it breaks", () => {
  it("the rune is gone with the axe", async () => {
    const { cookie, farmId } = await mage({ "iron-axe": 1 });
    await used(farmId, `${farmId}-last`, 1, "efficiency-1");
    expect((await json(await call(app, "POST", "/api/v1/me/foraging/forages", cookie, { woodlandId: "blossomwood-grove" })))).toMatchObject({ broke: "iron-axe", tools: [] });
    const left = await bag(farmId);
    expect([left["iron-axe"], left["efficiency-1"]]).toEqual([undefined, undefined]);
  });
});

describe("MAGIC-6: where runes come from", () => {
  it("nothing in the game gives, sells or makes one", () => {
    const { runes: _runes, ...magic } = balance.magic;
    for (const rune of RUNES) expect(JSON.stringify({ ...balance, magic })).not.toContain(rune);
  });
});
