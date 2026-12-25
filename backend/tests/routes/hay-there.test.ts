import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { hashToken } from "../../src/auth/session";
import { createApp } from "../../src/index";
import { balance } from "../../src/shared/balance";
import { gapAt, goldFor, mostBales, speedAt } from "../../src/shared/hay-there";
import { NOW, call, signedInFarm } from "../helpers/session";

// Covers docs/design/hay-there.md (server side and the shared numbers).

const START = "/api/v1/me/casino/hay-there";
const LAND = "/api/v1/me/casino/hay-there/landings";
let players = 0;
let clock = NOW;
const app = createApp(() => clock);
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- answers are checked field by field
const json = async (res: Response) => (await res.json()) as Record<string, any>;

async function pilot(energy = 1000) {
  clock = NOW;
  const cookie = await signedInFarm();
  const farmId = (await env.DB.prepare("select farm_id from sessions where token_hash = ?").bind(await hashToken(cookie.split("=")[1]!)).first<{ farm_id: string }>())!.farm_id;
  await env.DB.prepare("insert into characters (farm_id, user_name, user_name_key, icon_id, created_at, energy, energy_max, day_count, energy_x10) values (?, ?, ?, 'fox', ?, ?, 1000, 0, 1)")
    .bind(farmId, `Pilot ${++players}`, `pilot ${players}`, NOW, energy)
    .run();
  return { cookie, farmId };
}
const gold = async (farmId: string) => (await env.DB.prepare("select quantity from inventory where farm_id = ? and item_id = 'gold'").bind(farmId).first<{ quantity: number }>())?.quantity ?? 0;

describe("HAY-1, HAY-5: a run", () => {
  it("costs 1 energy and no Peachies; 1 Peachy for every 10 bales, with no cap", async () => {
    const { cookie, farmId } = await pilot();
    for (const [bales, pays] of [[10, 1], [29, 2], [1234, 123]] as const) {
      const res = await call(app, "POST", START, cookie);
      expect(res.status).toBe(201);
      const { runId } = await json(res);
      const before = await gold(farmId);
      clock += 1000 * 60 * 60;
      const landed = await call(app, "POST", LAND, cookie, { runId, bales });
      expect(landed.status).toBe(200);
      expect(await json(landed)).toEqual({ goldWon: pays, items: [{ itemId: "gold", quantity: before + pays }] });
      expect(await gold(farmId)).toBe(before + pays);
    }
    expect((await json(await call(app, "POST", START, cookie))).stats.energy.current).toBe(960);
  });

  it("too tired is refused; no character 404", async () => {
    const { cookie } = await pilot(0);
    const res = await call(app, "POST", START, cookie);
    expect(res.status).toBe(409);
    expect((await json(res)).error).toEqual({ code: "too_tired", message: "You need 10 energy to fly." });
    expect((await call(app, "POST", START, await signedInFarm())).status).toBe(404);
  });
});

describe("HAY-7: what the server checks", () => {
  it("each run is paid once, even with two claims at once; a new run ends the last", async () => {
    const { cookie, farmId } = await pilot();
    const first = await json(await call(app, "POST", START, cookie));
    const { runId } = await json(await call(app, "POST", START, cookie));
    clock += 60_000;
    expect((await call(app, "POST", LAND, cookie, { runId: first.runId, bales: 20 })).status).toBe(409);
    const answers = await Promise.all([0, 1].map(() => call(app, "POST", LAND, cookie, { runId, bales: 20 })));
    expect(answers.map((r) => r.status).sort()).toEqual([200, 409]);
    expect((await json(await call(app, "POST", LAND, cookie, { runId, bales: 20 }))).error.code).toBe("game_over");
    expect(await gold(farmId)).toBe(2);
  });

  it("more bales than there was time for are refused and pay nothing; the run can still land honestly", async () => {
    const { cookie, farmId } = await pilot();
    const { runId } = await json(await call(app, "POST", START, cookie));
    clock += 20_000;
    const most = mostBales(20_000);
    const res = await call(app, "POST", LAND, cookie, { runId, bales: most + 1 });
    expect(res.status).toBe(409);
    expect((await json(res)).error.code).toBe("too_many_bales");
    expect(await gold(farmId)).toBe(0);
    expect((await call(app, "POST", LAND, cookie, { runId, bales: most })).status).toBe(200);
  });

  it("bad input is refused, and so is a run that won nothing", async () => {
    const { cookie } = await pilot();
    const { runId } = await json(await call(app, "POST", START, cookie));
    for (const bad of ["not json", {}, { runId }, { runId: 1, bales: 10 }, { runId, bales: "10" }, { runId, bales: 10.5 }, { runId, bales: -10 }, { runId, bales: 9 }])
      expect((await call(app, "POST", LAND, cookie, bad)).status).toBe(400);
  });
});

describe("HAY-4: the shared numbers", () => {
  it("every 10 bales it's faster and the gaps tighter, up to a limit", () => {
    const H = balance.hayThere;
    expect([speedAt(0), speedAt(9), gapAt(9)]).toEqual([H.speed, H.speed, H.gap]);
    expect(speedAt(10)).toBeGreaterThan(speedAt(9));
    expect(gapAt(10)).toBeLessThan(gapAt(9));
    expect([speedAt(10_000), gapAt(10_000)]).toEqual([speedAt(H.harderEvery * H.hardestAfter), gapAt(H.harderEvery * H.hardestAfter)]);
    expect([goldFor(9), goldFor(10), goldFor(19), goldFor(20)]).toEqual([0, 1, 1, 2]);
    expect(mostBales(-5)).toBe(1);
  });
});
