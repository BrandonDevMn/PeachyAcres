import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { hashToken } from "../../src/auth/session";
import { stageGain, stageView } from "../../src/game/stages";
import { createApp } from "../../src/index";
import { chanceOf, harderBy } from "../../src/shared/chance";
import { NOW, call, picks, signedInFarm } from "../helpers/session";

// Covers docs/design/stages.md (server side).

let made = 0;
async function gatherer(day = 0, energy = 1000) {
  const cookie = await signedInFarm();
  const farmId = (await env.DB.prepare("select farm_id from sessions where token_hash = ?").bind(await hashToken(cookie.split("=")[1]!)).first<{ farm_id: string }>())!.farm_id;
  await env.DB.prepare("insert into characters (farm_id, user_name, user_name_key, icon_id, created_at, energy, energy_max, day_count) values (?, ?, ?, 'fox', ?, ?, 1000, ?)")
    .bind(farmId, `Stage Goer ${++made}`, `stage goer ${made}`, NOW, energy, day)
    .run();
  await env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?1, 'fishing-pole', 1), (?1, 'diamond-pickaxe', 1), (?1, 'axe', 1)").bind(farmId).run();
  return { cookie, farmId };
}

const PLACES = {
  fishing: ["/api/v1/me/fishing/casts", { spotId: "puddlewick-pond" }],
  mining: ["/api/v1/me/mining/swings", { tunnelId: "sproutstone-tunnel" }],
  foraging: ["/api/v1/me/foraging/forages", { woodlandId: "blossomwood-grove" }],
} as const;
// Every die on its highest side: every go finds something, however many dice it rolls.
const best = (sides: number) => sides - 1;
const lucky = createApp(() => NOW, best);
const unlucky = createApp(() => NOW, picks(0)); // none does
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- answers are checked field by field
const go = async (app: typeof lucky, cookie: string, what: keyof typeof PLACES) => (await (await call(app, "POST", PLACES[what][0], cookie, PLACES[what][1])).json()) as Record<string, any>;
const stagesOf = async (cookie: string) => ((await (await call(lucky, "GET", "/api/v1/me/stages", cookie)).json()) as { stages: { skill: string; world: number; stage: number; catches: number }[] }).stages.map((s) => `${s.skill} ${s.world}-${s.stage} ${s.catches}`);

describe("STAGE-1: stages and worlds", () => {
  it("1-1 to 1-10, then 2-1, without end", () => {
    const at = (catches: number) => { const s = stageView("fishing", catches); return `${s.world}-${s.stage} ${s.catches}/${s.needed}`; };
    expect([0, 9, 10, 99, 100, 199, 200, 1234].map(at)).toEqual(["1-1 0/10", "1-1 9/10", "1-2 0/10", "1-10 9/10", "2-1 0/10", "2-10 9/10", "3-1 0/10", "13-4 4/10"]);
    expect([0, 9, 10, 100].map((n) => stageGain("mining", n).movedUp)).toEqual([false, false, true, true]);
  });

  it("each activity has its own, and everyone starts at 1-1", async () => {
    const { cookie } = await gatherer();
    expect(await stagesOf(cookie)).toEqual(["fishing 1-1 0", "mining 1-1 0", "foraging 1-1 0"]);
    await go(lucky, cookie, "mining");
    await go(lucky, cookie, "foraging");
    await go(lucky, cookie, "foraging");
    expect(await stagesOf(cookie)).toEqual(["fishing 1-1 0", "mining 1-1 1", "foraging 1-1 2"]);
  });
});

describe("STAGE-2: ten catches", () => {
  it("the tenth catch moves up; a go that brings back several counts once", async () => {
    const { cookie, farmId } = await gatherer();
    const many = createApp(() => NOW, (sides) => (sides === 10 ? 0 : best(sides))); // Stone, and 5 of it
    const first = await go(many, cookie, "mining");
    expect(first.find.quantity).toBeGreaterThan(1);
    expect(first.stage).toEqual({ skill: "mining", world: 1, stage: 1, catches: 1, needed: 10, movedUp: false });
    await env.DB.prepare("update stages set catches = 9 where farm_id = ?").bind(farmId).run();
    expect((await go(many, cookie, "mining")).stage).toEqual({ skill: "mining", world: 1, stage: 2, catches: 0, needed: 10, movedUp: true });
  });

  it("a miss, a monster and a refused go don't count and don't set you back", async () => {
    const { cookie, farmId } = await gatherer();
    await go(lucky, cookie, "fishing");
    expect((await go(unlucky, cookie, "fishing")).stage).toBeUndefined();
    const monster = createApp(() => NOW, picks(0), undefined, () => 0);
    const met = await go(monster, cookie, "fishing");
    expect(met.battle).toBeDefined();
    expect(met.stage).toBeUndefined();
    expect((await go(lucky, cookie, "fishing")).error.code).toBe("in_battle");
    await env.DB.batch([env.DB.prepare("delete from battles where farm_id = ?").bind(farmId), env.DB.prepare("update characters set energy = 3 where farm_id = ?").bind(farmId)]);
    expect((await go(lucky, cookie, "fishing")).error.code).toBe("too_tired");
    expect((await stagesOf(cookie))[0]).toBe("fishing 1-1 1");
  });

  it("two goes at once with energy for one count one catch", async () => {
    const { cookie } = await gatherer(0, 10);
    await Promise.all([go(lucky, cookie, "fishing"), go(lucky, cookie, "fishing")]);
    expect((await stagesOf(cookie))[0]).toBe("fishing 1-1 1");
  });
});

/** This farm's catches this season in one activity. */
const reach = (farmId: string, skill: string, catches: number, season = 0) => env.DB.prepare("insert into stages (farm_id, skill, season, catches) values (?, ?, ?, ?)").bind(farmId, skill, season, catches).run();

describe("STAGE-3: a stage changes the chance and the dice, nothing else", () => {
  it("a high stage costs the same and still finds the main item", async () => {
    const low = await gatherer();
    const high = await gatherer();
    await reach(high.farmId, "fishing", 555);
    const strip = ({ stage: _stage, tools: _tools, finds: _finds, ...rest }: Record<string, unknown>) => rest;
    expect(strip(await go(lucky, high.cookie, "fishing"))).toEqual(strip(await go(lucky, low.cookie, "fishing")));
  });
});

describe("STAGE-6, GATHER-4: each cleared stage takes 2 points off", () => {
  it("nothing at 1-1, then 2 for each stage before it", () => {
    const off = (world: number, stage: number) => harderBy({ world, stage });
    expect([off(1, 1), off(1, 2), off(1, 10), off(2, 1), off(3, 1)]).toEqual([0, 2, 18, 20, 40]);
  });

  it("comes off the whole sum before the maximum, and never goes below 5%", () => {
    expect(chanceOf(1, -2)).toBe(58);
    expect(chanceOf(51, 20 - 10)).toBe(100); // 130 less 10 is still over the top
    expect(chanceOf(1, -500)).toBe(5);
  });

  // Level 1 with a Wooden pole finds on 41 or more; the d100 is the first die.
  const rolls = (d100: number) => createApp(() => NOW, picks(d100 - 1, 0, 0));
  it.each([
    [0, 41, true], [0, 40, false], [10, 43, true], [10, 42, false], [105, 61, true], [105, 60, false], [5000, 96, true], [5000, 95, false],
  ])("with %s catches a roll of %s finds something: %s", async (catches, roll, found) => {
    const { cookie, farmId } = await gatherer();
    if (catches) await reach(farmId, "fishing", catches);
    expect((await go(rolls(roll), cookie, "fishing")).catch !== null).toBe(found);
  });

  it("a Diamond pickaxe's bonus still counts, another activity's stage doesn't, and neither does last season's", async () => {
    const { cookie, farmId } = await gatherer();
    await reach(farmId, "mining", 100); // 60 + 20 - 20
    await reach(farmId, "fishing", 100, 7);
    expect((await go(rolls(41), cookie, "mining")).find).not.toBeNull();
    expect((await go(rolls(40), cookie, "mining")).find).toBeNull();
    expect((await go(rolls(41), cookie, "foraging")).find).not.toBeNull();
    expect((await go(rolls(41), cookie, "fishing")).catch).not.toBeNull();
  });
});

describe("STAGE-4: a new season starts again", () => {
  it("sleeping into Summer puts all three back at 1-1, and the next catch counts from there", async () => {
    const { cookie, farmId } = await gatherer(29);
    await env.DB.prepare("insert into stages (farm_id, skill, season, catches) values (?1, 'fishing', 0, 47), (?1, 'mining', 0, 12)").bind(farmId).run();
    expect((await stagesOf(cookie))[0]).toBe("fishing 1-5 7");
    expect((await call(lucky, "POST", "/api/v1/me/sleep", cookie)).status).toBe(200);
    expect(await stagesOf(cookie)).toEqual(["fishing 1-1 0", "mining 1-1 0", "foraging 1-1 0"]);
    const res = (await (await call(lucky, "POST", "/api/v1/me/fishing/casts", cookie, { spotId: "sizzlewater-pond" })).json()) as { stage: unknown };
    expect(res.stage).toMatchObject({ world: 1, stage: 1, catches: 1 });
  });

  it("the same season a year later doesn't bring the old stage back", async () => {
    const { cookie, farmId } = await gatherer(120);
    await env.DB.prepare("insert into stages (farm_id, skill, season, catches) values (?, 'fishing', 0, 47)").bind(farmId).run();
    expect((await stagesOf(cookie))[0]).toBe("fishing 1-1 0");
  });
});

describe("STAGE-7, STAGE-8: gathering at a stage already reached", () => {
  const rolls = (d100: number) => createApp(() => NOW, picks(d100 - 1, 0, 0));
  const at = async (app: typeof lucky, cookie: string, what: keyof typeof PLACES, stage: unknown) => {
    const res = await call(app, "POST", PLACES[what][0], cookie, { ...PLACES[what][1], stage });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- answers are checked field by field
    return { status: res.status, body: (await res.json()) as Record<string, any> };
  };
  const row = (farmId: string) => env.DB.prepare("select energy from characters where farm_id = ?").bind(farmId).first<{ energy: number }>();

  it.each(["fishing", "mining", "foraging"] as const)("%s: a cleared stage gives its find and XP but no catch; the furthest one counts", async (what) => {
    const { cookie, farmId } = await gatherer();
    await reach(farmId, what, 14); // 1-2, 4/10
    const old = await at(lucky, cookie, what, { world: 1, stage: 1 });
    expect(old.status).toBe(200);
    expect(old.body[what === "fishing" ? "catch" : "find"]).not.toBeNull();
    expect(old.body.skill.xp).toBe(1);
    expect(old.body.stage).toBeUndefined();
    const spent = await row(farmId);
    expect(spent!.energy).toBeLessThan(1000);
    expect(await stagesOf(cookie)).toContain(`${what} 1-2 4`);
    expect((await at(lucky, cookie, what, { world: 1, stage: 2 })).body.stage).toMatchObject({ world: 1, stage: 2, catches: 5 });
  });

  // Level 1, a Wooden pole, 1-5 reached: 1-1 finds on 41, 1-3 on 45, 1-5 on 49.
  it.each([[1, 41, true], [1, 40, false], [3, 45, true], [3, 44, false], [5, 49, true], [5, 48, false]])("STAGE-6: at 1-%s a roll of %s finds something: %s", async (stage, roll, found) => {
    const { cookie, farmId } = await gatherer();
    await reach(farmId, "fishing", 40);
    expect((await at(rolls(roll), cookie, "fishing", { world: 1, stage })).body.catch !== null).toBe(found);
  });

  it.each(["fishing", "mining", "foraging"] as const)("%s: a stage not reached yet is refused and costs nothing", async (what) => {
    const { cookie, farmId } = await gatherer();
    await reach(farmId, what, 9);
    const no = await at(lucky, cookie, what, { world: 1, stage: 2 });
    expect([no.status, no.body.error]).toEqual([409, { code: "stage_locked", message: "You haven't reached that stage yet." }]);
    expect((await row(farmId))!.energy).toBe(1000);
    expect(await stagesOf(cookie)).toContain(`${what} 1-1 9`);
  });

  it("last season's stages are locked again", async () => {
    const { cookie, farmId } = await gatherer();
    await reach(farmId, "fishing", 40, 7);
    expect((await at(lucky, cookie, "fishing", { world: 1, stage: 2 })).status).toBe(409);
  });

  it.each([null, "1-1", {}, { world: 0, stage: 1 }, { world: 1, stage: 11 }, { world: 1, stage: 1.5 }, { world: "1", stage: 1 }])("%j isn't a stage", async (stage) => {
    const { cookie } = await gatherer();
    expect((await at(lucky, cookie, "fishing", stage)).status).toBe(400);
  });
});
