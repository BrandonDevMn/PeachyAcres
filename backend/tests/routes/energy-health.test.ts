import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { createApp } from "../../src/index";
import { NOW, call, signedInFarm } from "../helpers/session";

// Covers docs/design/player.md (server side).

const app = createApp(() => NOW, () => 0);
const PATH = "/api/v1/me/character";
const FULL = { energy: { current: 1000, max: 1000 }, health: { current: 10, max: 10 } };
/** Spring 01, Year 01, docs/design/time.md. */
const START = { dayCount: 0, year: 1, month: "sprong", day: 1 };

async function farmIdOf(cookie: string): Promise<string> {
  const token = cookie.split("=")[1]!;
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  const hash = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
  const row = await env.DB.prepare("select farm_id from sessions where token_hash = ?").bind(hash).first<{ farm_id: string }>();
  return row!.farm_id;
}

describe("PLAYER-9: a new character starts full, stored on the server", () => {
  it("creating a character answers and stores full energy and health", async () => {
    const cookie = await signedInFarm();
    const res = await call(app, "POST", PATH, cookie, { userName: "SunnyPeach42", iconId: "fox" });
    expect(res.status).toBe(201);
    expect(((await res.json()) as { character: { stats: unknown } }).character.stats).toEqual(FULL);
    const row = await env.DB.prepare("select energy, energy_max, health, health_max from characters where farm_id = ?")
      .bind(await farmIdOf(cookie))
      .first();
    expect(row).toEqual({ energy: 1000, energy_max: 1000, health: 10, health_max: 10 });
  });
});

describe("PLAYER-9: characters made before the change keep 10 of 10 (100 of 100 now, PLAYER-17)", () => {
  it("a row saved by older code (column defaults) is not raised to what new ones get", async () => {
    const cookie = await signedInFarm();
    await env.DB.prepare("insert into characters (farm_id, user_name, user_name_key, icon_id, created_at) values (?, ?, ?, ?, ?)")
      .bind(await farmIdOf(cookie), "OldTimer1", "oldtimer1", "fox", NOW)
      .run();
    expect(await (await call(app, "GET", PATH, cookie)).json()).toEqual({
      character: {
        userName: "OldTimer1",
        iconId: "fox",
        stats: { energy: { current: 100, max: 100 }, health: { current: 10, max: 10 } },
        date: START,
        level: 1, levelProgress: { sum: 6, next: 10 }, // docs/design/player.md
      },
    });
  });
});

describe("PLAYER-10: the response shape", () => {
  it("GET answers the stored values, current over max", async () => {
    const cookie = await signedInFarm();
    await call(app, "POST", PATH, cookie, { userName: "MossyBadger11", iconId: "fox" });
    await env.DB.prepare("update characters set energy = 30, energy_max = 120, health = 7 where farm_id = ?")
      .bind(await farmIdOf(cookie))
      .run();
    expect(await (await call(app, "GET", PATH, cookie)).json()).toEqual({
      character: {
        userName: "MossyBadger11",
        iconId: "fox",
        stats: { energy: { current: 30, max: 120 }, health: { current: 7, max: 10 } },
        date: START,
        level: 1, levelProgress: { sum: 6, next: 10 }, // docs/design/player.md
      },
    });
  });

  it("the profile save answers the same shape, keeping the stats", async () => {
    const cookie = await signedInFarm();
    await call(app, "POST", PATH, cookie, { userName: "CozyOtter12", iconId: "fox" });
    await env.DB.prepare("update characters set health = 4 where farm_id = ?").bind(await farmIdOf(cookie)).run();
    const res = await call(app, "PATCH", PATH, cookie, { userName: "CozyOtter12", iconId: "frog" });
    expect(await res.json()).toEqual({
      character: { userName: "CozyOtter12", iconId: "frog", stats: { ...FULL, health: { current: 4, max: 10 } }, date: START, level: 1, levelProgress: { sum: 6, next: 10 } },
    });
  });
});
