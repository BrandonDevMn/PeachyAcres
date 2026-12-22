import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { hashToken } from "../../src/auth/session";
import { stageGain, stageView } from "../../src/game/stages";
import { createApp } from "../../src/index";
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

describe("STAGE-3: only a counter", () => {
  it("a high stage finds, costs and rolls the same", async () => {
    const low = await gatherer();
    const high = await gatherer();
    await env.DB.prepare("insert into stages (farm_id, skill, season, catches) values (?, 'fishing', 0, 555)").bind(high.farmId).run();
    const strip = ({ stage: _stage, tools: _tools, ...rest }: Record<string, unknown>) => rest;
    expect(strip(await go(lucky, high.cookie, "fishing"))).toEqual(strip(await go(lucky, low.cookie, "fishing")));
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
