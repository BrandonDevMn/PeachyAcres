import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { hashToken } from "../../src/auth/session";
import { createApp } from "../../src/index";
import { balance } from "../../src/shared/balance";
import { NOW, call, signedInFarm } from "../helpers/session";

import { rollGo } from "../../src/game/gather";
import { xpForLevel } from "../../src/game/skills";
import { ELEMENTS, RUNES, enchanted, runeFits, runeKind, runeOf } from "../../src/shared/magic";
import { type RuneNumbers, TOOL_KINDS, type ToolKind, runeNumbers, toolInfo, toolsOf } from "../../src/shared/tools";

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
  it("27 runes, in nine kinds", () => {
    const of = (kind: string, key: keyof RuneNumbers) => RUNES.filter((r) => runeKind(r) === kind).map((r) => runeNumbers(r)[key]);
    expect(RUNES).toHaveLength(27);
    expect([of("efficiency", "energyOff"), of("luck", "luck"), of("unbreaking", "wearOff")]).toEqual([[25, 35, 50], [5, 10, 15], [25, 50, 75]]);
    expect([of("wisdom", "xpTimes"), of("fortune", "fortune"), of("fortune", "rareTimes")]).toEqual([[2, 3, 4], [5, 10, 15], [1.25, 1.5, 2]]);
    for (const e of ELEMENTS) expect([of(e, "element"), of(e, "damage"), of(e, "block")]).toEqual([[e, e, e], [1, 2, 3], [2, 4, 6]]);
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

  it("which rune goes on what, whatever the tier, and none on a Trusty tool", () => {
    const gather = ["efficiency", "luck", "unbreaking", "wisdom", "fortune"];
    const animal = ["efficiency", "luck", "unbreaking", "wisdom"];
    const takes: Record<ToolKind, string[]> = {
      "fishing-pole": gather, pickaxe: gather, axe: gather, "watering-can": animal, "milk-pail": animal,
      sword: [...animal, ...ELEMENTS], armor: ["unbreaking", "wisdom", ...ELEMENTS],
    };
    for (const rune of RUNES) for (const kind of TOOL_KINDS) for (const t of toolsOf(kind)) expect(runeFits(rune, t.itemId)).toBe(!t.lasting && takes[kind].includes(runeKind(rune)));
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
    // 39 + level 1 + Iron's 15 is 55%, so 46 and up finds; with Luck 3 it's 70%, 31 and up. This rolls 36.
    const thirtySix = createApp(() => NOW, (n) => Math.min(35, n - 1));
    const go = async (rune: string | null) => {
      const { cookie, farmId } = await mage({ "iron-axe": 1 });
      await used(farmId, `${farmId}-axe`, 100, rune);
      await call(thirtySix, "POST", "/api/v1/me/foraging/forages", cookie, { woodlandId: "blossomwood-grove" });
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
  it("nothing in the game gives, sells or makes one; Brewce only buys them", () => {
    const { runes: _runes, ...magic } = balance.magic;
    const { brewce: _brewce, ...buys } = balance.shops.buys;
    for (const rune of RUNES) expect(JSON.stringify({ ...balance, magic, shops: { ...balance.shops, buys } })).not.toContain(rune);
  });
});

/** A tool with a rune, new but for that, and in use. */
const own = async (farmId: string, itemId: string, kind: ToolKind, rune: string, uses = 100) => {
  await env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?, ?, 1) on conflict (farm_id, item_id) do nothing").bind(farmId, itemId).run();
  await env.DB.prepare("insert into tools (id, farm_id, item_id, uses_left, rune) values (?, ?, ?, ?, ?)").bind(`${farmId}-${kind}`, farmId, itemId, uses, rune).run();
  await env.DB.prepare("insert into tool_picks (farm_id, kind, item_id, tool_id) values (?, ?, ?, ?)").bind(farmId, kind, itemId, `${farmId}-${kind}`).run();
};
const gained = async (farmId: string, skill: string) => (await env.DB.prepare("select gained from skills where farm_id = ? and skill = ?").bind(farmId, skill).first<{ gained: number }>())?.gained ?? 0;

describe("MAGIC-4: Wisdom", () => {
  it("multiplies the XP of a go, one time for each tier and one", async () => {
    for (const [rune, xp] of [["wisdom-1", 20], ["wisdom-2", 30], ["wisdom-3", 40]] as const) {
      const { cookie, farmId } = await farmer({});
      await own(farmId, "iron-axe", "axe", rune);
      const go = await json(await call(app, "POST", "/api/v1/me/foraging/forages", cookie, { woodlandId: "blossomwood-grove" }));
      expect([go.skill.xp, await gained(farmId, "foraging")]).toEqual([xp, xp]);
    }
  });

  it("each crop watered too: 4 XP a crop with Wisdom 3, one at a time or all at once", async () => {
    const { cookie, farmId } = await farmer({});
    await own(farmId, "iron-watering-can", "watering-can", "wisdom-3");
    for (const slot of [1, 2, 3]) await env.DB.prepare("insert into field_slots (farm_id, slot, crop, planted_day, watered_days) values (?, ?, 'strawberry', 0, 0)").bind(farmId, slot).run();
    expect((await call(app, "POST", "/api/v1/me/field/waterings", cookie, { slot: 1 })).status).toBe(200);
    expect(await gained(farmId, "farming")).toBe(4);
    expect((await call(app, "POST", "/api/v1/me/field/all", cookie, { action: "water" })).status).toBe(200);
    expect(await gained(farmId, "farming")).toBe(12);
  });
});

describe("SKILL-19: XP from before counts ten times", () => {
  it("the same level as ever, and new XP on top", async () => {
    const { cookie, farmId } = await farmer({});
    // 30 old XP was level 3 when a level took ten times its number.
    await env.DB.prepare("insert into skills (farm_id, skill, xp) values (?, 'foraging', 30)").bind(farmId).run();
    await own(farmId, "iron-axe", "axe", "luck-1");
    const mine = (body: { skills: { skill: string }[] }) => body.skills.find((s) => s.skill === "foraging");
    expect(mine((await json(await call(app, "GET", "/api/v1/me/skills", cookie))) as never)).toMatchObject({ level: 3, xp: 0, xpToNext: 300 });
    expect(xpForLevel(3)).toBe(300);
    await call(app, "POST", "/api/v1/me/foraging/forages", cookie, { woodlandId: "blossomwood-grove" });
    expect(await env.DB.prepare("select xp, gained from skills where farm_id = ?").bind(farmId).first()).toEqual({ xp: 30, gained: 10 });
    expect(mine((await json(await call(app, "GET", "/api/v1/me/skills", cookie))) as never)).toMatchObject({ level: 3, xp: 10 });
  });
});

describe("SKILL-2: a hit taken in armor", () => {
  const fight = async (more: { armor?: string; hits: boolean }) => {
    const { cookie, farmId } = await farmer({ sword: 1 });
    if (more.armor) await own(farmId, "stone-armor", "armor", more.armor);
    await env.DB.prepare("insert into battles (id, farm_id, enemy, place_id, level, enemy_hp, enemy_hp_max, created_at, updated_at) values (?1, ?1, 'rattlebones', 'x', 1, 50, 50, 0, 0)").bind(farmId).run();
    // Your swing misses; the monster's weak move hits or misses.
    const rolls = [99, 1, more.hits ? 0 : 99, 0];
    const fighting = createApp(() => NOW, () => 0, undefined, () => rolls.shift()!);
    return { farmId, res: await call(fighting, "POST", "/api/v1/me/battle/turns", cookie, { battleId: farmId, turn: 0, requestId: "r1", action: "attack" }) };
  };
  it("earns Combat XP on top of the Attack's, more with Wisdom; a miss or no armor doesn't", async () => {
    const xp = async (more: Parameters<typeof fight>[0]) => {
      const { farmId, res } = await fight(more);
      expect(res.status).toBe(200);
      return gained(farmId, "combat");
    };
    expect([await xp({ armor: "unbreaking-1", hits: true }), await xp({ armor: "wisdom-3", hits: true }), await xp({ armor: "wisdom-3", hits: false }), await xp({ hits: true })]).toEqual([20, 50, 10, 10]);
  });
});

describe("MAGIC-9: the elements", () => {
  it("one for each season", () => {
    expect(M.elements).toEqual({ earth: "sprong", fire: "soomer", wind: "fumble", water: "winturr" });
  });
});

describe("MAGIC-10: an element", () => {
  it("adds damage to a Sword and makes it that element; armor blocks more of it, and nothing else changes", () => {
    expect(enchanted("iron-sword", "fire-2")).toEqual({ ...toolInfo("iron-sword")!, damageBonus: 5, element: "fire" });
    expect(enchanted("iron-armor", "water-3")).toEqual({ ...toolInfo("iron-armor")!, element: "water", elementBlock: 6 });
  });
});

describe("SKILL-2: a monster that goes first and hits your armor", () => {
  it("earns the XP as the fight starts, once", async () => {
    const { cookie, farmId } = await farmer({ sword: 1 }, { health: 10 });
    await own(farmId, "stone-armor", "armor", "wisdom-1");
    // Which enemy; then you roll low and it rolls high, and its weak move hits.
    const rolls = [0, 0, 19, 1, 0, 0];
    const first = createApp(() => NOW, () => 0, undefined, () => rolls.shift() ?? 0);
    const res = await call(first, "POST", "/api/v1/me/delving/fights", cookie, {});
    const body = await json(res);
    expect([res.status, body.events.at(-1).type, body.skill?.xp, await gained(farmId, "combat")]).toEqual([201, "enemy_hit", 20, 20]);
    expect((await call(first, "POST", "/api/v1/me/delving/fights", cookie, {})).status).toBe(409);
    expect(await gained(farmId, "combat")).toBe(20);
  });
});

describe("GATHER-5, MAGIC-4: Fortune in the mine", () => {
  const swing = (rune: "fortune-3" | null, roll: number) => {
    const rolls = [99, roll - 1];
    return rollGo(() => rolls.shift()!, { gather: "mining", at: { world: 1, stage: 5 }, harder: 0, month: 12, level: 1, tool: enchanted("stone-pickaxe", rune)! }).finds.map((f) => f.itemId);
  };
  it("moves its points from Stone to Coal: Coal on 76+ with Fortune 3, not 91+", () => {
    expect([swing(null, 90), swing(null, 91), swing("fortune-3", 75), swing("fortune-3", 76)]).toEqual([["stone"], ["coal"], ["stone"], ["coal"]]);
  });
});
