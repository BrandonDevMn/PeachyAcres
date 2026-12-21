import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { hashToken } from "../../src/auth/session";
import { createApp } from "../../src/index";
import { BUILD_INFO } from "../../src/shared/build-info";
import { NOW, call, signedInFarm } from "../helpers/session";

// Covers docs/design/account.md (server side).

const app = createApp(() => NOW);

async function farmIdOf(cookie: string) {
  const row = await env.DB.prepare("select farm_id from sessions where token_hash = ?")
    .bind(await hashToken(cookie.replace("pa_session=", "")))
    .first<{ farm_id: string }>();
  return row!.farm_id;
}

/** A complete farm: session, character with starting items, farm setup, and a passkey. */
async function fullFarm(name: string) {
  const cookie = await signedInFarm();
  await call(app, "POST", "/api/v1/me/character", cookie, { userName: name, iconId: "fox" });
  // docs/design/player.md: farm names are unique, so each gets its own.
  await call(app, "POST", "/api/v1/me/farm", cookie, { name: `${name} Farm`.slice(0, 20), iconId: "cottage" });
  const farmId = await farmIdOf(cookie);
  await env.DB.prepare("insert into passkeys (credential_id, farm_id, public_key, sign_count, created_at) values (?, ?, 'pk', 0, ?)")
    .bind(`cred-${name}`, farmId, NOW)
    .run();
  return { cookie, farmId };
}

async function countsFor(farmId: string) {
  const one = async (sql: string) => ((await env.DB.prepare(sql).bind(farmId).first<{ n: number }>())!).n;
  return {
    farms: await one("select count(*) as n from farms where id = ?"),
    passkeys: await one("select count(*) as n from passkeys where farm_id = ?"),
    sessions: await one("select count(*) as n from sessions where farm_id = ?"),
    characters: await one("select count(*) as n from characters where farm_id = ?"),
    farmProfiles: await one("select count(*) as n from farm_profiles where farm_id = ?"),
    inventory: await one("select count(*) as n from inventory where farm_id = ?"),
  };
}

describe("ACCOUNT-13: Delete everything", () => {
  it("erases this farm's data, clears the cookie, and the old session gets 401", async () => {
    const mine = await fullFarm("SunnyPeach42");
    const other = await fullFarm("CozyOtter7");
    // docs/design/town.md: nobody starts with items, so each farm gets some to erase.
    for (const farmId of [mine.farmId, other.farmId]) {
      await env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?, 'gold', 10), (?, 'pickaxe', 1), (?, 'trout', 2)").bind(farmId, farmId, farmId).run();
    }
    expect(await countsFor(mine.farmId)).toEqual({ farms: 1, passkeys: 1, sessions: 1, characters: 1, farmProfiles: 1, inventory: 3 });

    const res = await call(app, "DELETE", "/api/v1/me", mine.cookie);
    expect(res.status).toBe(204);
    expect(await res.text()).toBe("");
    expect(res.headers.get("set-cookie")).toMatch(/pa_session=;.*Max-Age=0/);

    expect(await countsFor(mine.farmId)).toEqual({ farms: 0, passkeys: 0, sessions: 0, characters: 0, farmProfiles: 0, inventory: 0 });
    expect(await countsFor(other.farmId)).toEqual({ farms: 1, passkeys: 1, sessions: 1, characters: 1, farmProfiles: 1, inventory: 3 });
    expect((await call(app, "GET", "/api/v1/me", mine.cookie)).status).toBe(401);
    // The freed user name can be used again.
    const next = await signedInFarm();
    expect((await call(app, "POST", "/api/v1/me/character", next, { userName: "SunnyPeach42", iconId: "frog" })).status).toBe(201);
  });

  it("works for a farm that never finished setup", async () => {
    const cookie = await signedInFarm();
    const farmId = await farmIdOf(cookie);
    expect((await call(app, "DELETE", "/api/v1/me", cookie)).status).toBe(204);
    expect((await countsFor(farmId)).farms).toBe(0);
  });

  it("needs a session", async () => {
    expect((await call(app, "DELETE", "/api/v1/me")).status).toBe(401);
  });
});

describe("ACCOUNT-10, FE-19: build stamp", () => {
  it("is served without a session and matches the shared file", async () => {
    const res = await call(app, "GET", "/api/v1/version");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(BUILD_INFO);
  });
});
