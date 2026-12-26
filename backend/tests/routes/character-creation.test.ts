import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { isValidName } from "../../src/game/character";
import { createApp } from "../../src/index";
import { NAME_TRIES, cryptoRandomInt } from "../../src/routes/character";
import { NOW, call, picks, signedInFarm } from "../helpers/session";

/** A fresh character's energy and health, docs/design/player.md. */
const FULL = { energy: { current: 1000, max: 1000 }, health: { current: 10, max: 10 } };
/** Spring 01, Year 01, docs/design/time.md. */
const START = { dayCount: 0, year: 1, month: "sprong", day: 1 };

// Covers docs/design/player.md (server side).

const app = createApp(() => NOW);

describe("BE-23: every character route needs a session", () => {
  it("answers 401 without one", async () => {
    expect((await call(app, "GET", "/api/v1/me/character")).status).toBe(401);
    expect((await call(app, "GET", "/api/v1/me/character/name-suggestion")).status).toBe(401);
    expect((await call(app, "POST", "/api/v1/me/character", undefined, { userName: "SunnyPeach42", iconId: "fox" })).status).toBe(401);
  });
});

describe("PLAYER-1: does this farm have a character?", () => {
  it("is null before saving and the character after", async () => {
    const cookie = await signedInFarm();
    expect(await (await call(app, "GET", "/api/v1/me/character", cookie)).json()).toEqual({ character: null });
    await call(app, "POST", "/api/v1/me/character", cookie, { userName: "CozyOtter7", iconId: "frog" });
    expect(await (await call(app, "GET", "/api/v1/me/character", cookie)).json()).toEqual({
      character: { userName: "CozyOtter7", iconId: "frog", stats: FULL, date: START, level: 1, levelProgress: { sum: 6, next: 10 } },
    });
  });
});

describe("PLAYER-6: name suggestions", () => {
  it("suggests a valid name, and a different one on the next try", async () => {
    const cookie = await signedInFarm();
    const seq = createApp(() => NOW, picks(0, 0, 0, 1, 1, 1));
    const first = (await (await call(seq, "GET", "/api/v1/me/character/name-suggestion", cookie)).json()) as { userName: string };
    const second = (await (await call(seq, "GET", "/api/v1/me/character/name-suggestion", cookie)).json()) as { userName: string };
    expect(first.userName).toBe("AmberAcorn1");
    expect(second.userName).toBe("BreezyBadger2");
    expect(isValidName(first.userName)).toBe(true);
  });

  it("skips names that are already used (any case)", async () => {
    await call(app, "POST", "/api/v1/me/character", await signedInFarm(), { userName: "DapperClover4", iconId: "fox" });
    // Dapper=7, Clover=9, 4 -> taken; then Dapper Clover 5 -> free
    const seq = createApp(() => NOW, picks(7, 9, 3, 7, 9, 4));
    const res = (await (await call(seq, "GET", "/api/v1/me/character/name-suggestion", await signedInFarm())).json()) as { userName: string };
    expect(res.userName).toBe("DapperClover5");
  });

  it("gives up with 503 after the set number of tries", async () => {
    await call(app, "POST", "/api/v1/me/character", await signedInFarm(), { userName: "AmberAcorn1", iconId: "fox" });
    let tries = 0;
    const stuck = createApp(() => NOW, () => {
      tries++;
      return 0;
    });
    const res = await call(stuck, "GET", "/api/v1/me/character/name-suggestion", await signedInFarm());
    expect(res.status).toBe(503);
    expect(tries).toBe(NAME_TRIES * 3);
  });

  it("uses a crypto random number in range by default", () => {
    for (let i = 0; i < 200; i++) {
      const n = cryptoRandomInt(40);
      expect(n).toBeGreaterThanOrEqual(0);
      expect(n).toBeLessThan(40);
    }
  });
});

describe("PLAYER-2: saving", () => {
  it("stores the character with a lower-case key and returns it", async () => {
    const cookie = await signedInFarm();
    const res = await call(app, "POST", "/api/v1/me/character", cookie, { userName: "MistyMaple300", iconId: "plague-doctor" });
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ character: { userName: "MistyMaple300", iconId: "plague-doctor", stats: FULL, date: START, level: 1, levelProgress: { sum: 6, next: 10 } } });
    const row = await env.DB.prepare("select user_name, user_name_key, icon_id, created_at from characters where user_name = ?")
      .bind("MistyMaple300")
      .first();
    expect(row).toEqual({ user_name: "MistyMaple300", user_name_key: "mistymaple300", icon_id: "plague-doctor", created_at: NOW });
  });
});

describe("PLAYER-4: the server rejects bad input", () => {
  it("names that break docs/design/player.md's rules, unknown icon, missing fields, not JSON", async () => {
    const cookie = await signedInFarm();
    const bad = [
      { userName: "Jo", iconId: "fox" },
      { userName: "A twenty-one long name", iconId: "fox" },
      { userName: "Peach 🍑", iconId: "fox" },
      { userName: "SunnyPeach4", iconId: "mermaid" },
      { userName: "SunnyPeach4", avatar: { skin: "tan" } },
      { iconId: "fox" },
      { userName: 42, iconId: "fox" },
      "not json",
    ];
    for (const body of bad) expect((await call(app, "POST", "/api/v1/me/character", cookie, body)).status, JSON.stringify(body)).toBe(400);
    expect(await (await call(app, "GET", "/api/v1/me/character", cookie)).json()).toEqual({ character: null });
  });
});

describe("PLAYER-5: a name someone else saved first", () => {
  it("answers 409 with a fresh suggestion, ignoring case", async () => {
    await call(app, "POST", "/api/v1/me/character", await signedInFarm(), { userName: "JollyRobin12", iconId: "fox" });
    const seq = createApp(() => NOW, picks(19, 32, 0));
    const res = await call(seq, "POST", "/api/v1/me/character", await signedInFarm(), { userName: "JollyRobin12", iconId: "ghost" });
    expect(res.status).toBe(409);
    const body = (await res.json()) as { error: { code: string; suggestion: string } };
    expect(body.error.code).toBe("name_taken");
    expect(body.error.suggestion).toBe("MerryRobin1");
    // Same name in different case is also taken (spec rule 2).
    await call(app, "POST", "/api/v1/me/character", await signedInFarm(), { userName: "LuckyLamb9", iconId: "fox" });
    const lower = await call(app, "POST", "/api/v1/me/character", await signedInFarm(), { userName: "LuckyLamb9", iconId: "fox" });
    expect(lower.status).toBe(409);
  });
});

describe("PLAYER-3: one character per farm", () => {
  it("refuses a second save", async () => {
    const cookie = await signedInFarm();
    await call(app, "POST", "/api/v1/me/character", cookie, { userName: "TidyTulip5", iconId: "fox" });
    const again = await call(app, "POST", "/api/v1/me/character", cookie, { userName: "TidyTurnip6", iconId: "frog" });
    expect(again.status).toBe(409);
    expect(await again.json()).toEqual({ error: { code: "already_exists", message: "Character already exists" } });
  });

  it("refuses the loser of two saves sent at the same moment", async () => {
    const cookie = await signedInFarm();
    const [a, b] = await Promise.all([
      call(app, "POST", "/api/v1/me/character", cookie, { userName: "WittyWillow8", iconId: "fox" }),
      call(app, "POST", "/api/v1/me/character", cookie, { userName: "ZestyWillow8", iconId: "frog" }),
    ]);
    expect([a.status, b.status].sort()).toEqual([201, 409]);
    const count = await env.DB.prepare("select count(*) as n from characters where user_name in ('WittyWillow8','ZestyWillow8')").first();
    expect(count).toEqual({ n: 1 });
  });
});

describe("BE-22: no personal data", () => {
  it("characters has only the spec's columns", async () => {
    const cols = (await env.DB.prepare("select name from pragma_table_info('characters') order by cid").all<{ name: string }>()).results;
    expect(cols.map((c) => c.name)).toEqual([
      "farm_id",
      "user_name",
      "user_name_key",
      "icon_id",
      "created_at",
      // Added by docs/design/player.md: game stats, not personal data.
      "energy",
      "energy_max",
      "health",
      "health_max",
      // Added by docs/design/time.md.
      "day_count",
      "plots", // docs/design/farming.md
      "plots_mark", // docs/design/farming.md
      "barns", // docs/design/animals.md
      "barns_mark", // docs/design/animals.md
      "coops", // docs/design/animals.md
      "coops_mark", // docs/design/animals.md
      "level", // docs/design/player.md: a game stat, not personal data
      "casino_mark", // docs/design/casino.md
      "dog_beds", // docs/design/dogs.md
      "dog_beds_mark", // docs/design/dogs.md
      "meal_mark", // docs/design/kitchen.md
      "energy_x10", // docs/design/player.md
      "avatar_skin", // docs/ux/avatar.md
      "avatar_hair",
      "avatar_eyes",
      "avatar_look",
      "clothed",
    ]);
  });
});
