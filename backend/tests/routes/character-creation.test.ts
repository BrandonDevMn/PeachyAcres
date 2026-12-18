import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { hashToken } from "../../src/auth/session";
import { isValidName } from "../../src/game/character";
import { createApp } from "../../src/index";
import { NAME_TRIES, cryptoRandomInt } from "../../src/routes/character";

// Covers docs/specs/003-character-creation.md, AC-1 to AC-3 and AC-5 to AC-8 (server side).

const NOW = 1_800_000_000_000;

/** Picks from a fixed list of numbers, over and over. */
function picks(...values: number[]) {
  let i = 0;
  return () => values[i++ % values.length]!;
}

/** A signed-in farm: a farm row and a session, without going through a passkey. */
async function signedInFarm(): Promise<string> {
  const farmId = crypto.randomUUID();
  const token = crypto.randomUUID();
  await env.DB.batch([
    env.DB.prepare("insert into farms (id, created_at) values (?, ?)").bind(farmId, NOW),
    env.DB.prepare("insert into sessions (token_hash, farm_id, created_at, expires_at) values (?, ?, ?, ?)").bind(
      await hashToken(token),
      farmId,
      NOW,
      NOW + 1_000_000,
    ),
  ]);
  return `pa_session=${token}`;
}

function call(app: ReturnType<typeof createApp>, method: string, path: string, cookie?: string, body?: unknown) {
  return app.request(
    path,
    {
      method,
      headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}) },
      body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
    },
    env,
  );
}

const app = createApp(() => NOW);

describe("AC-6: every character route needs a session", () => {
  it("answers 401 without one", async () => {
    expect((await call(app, "GET", "/api/character")).status).toBe(401);
    expect((await call(app, "POST", "/api/character/name")).status).toBe(401);
    expect((await call(app, "POST", "/api/character", undefined, { userName: "SunnyPeach42", iconId: "fox" })).status).toBe(401);
  });
});

describe("AC-1: does this farm have a character?", () => {
  it("is null before saving and the character after", async () => {
    const cookie = await signedInFarm();
    expect(await (await call(app, "GET", "/api/character", cookie)).json()).toEqual({ character: null });
    await call(app, "POST", "/api/character", cookie, { userName: "CozyOtter7", iconId: "frog" });
    expect(await (await call(app, "GET", "/api/character", cookie)).json()).toEqual({
      character: { userName: "CozyOtter7", iconId: "frog" },
    });
  });
});

describe("AC-2 and AC-3: name suggestions", () => {
  it("suggests a valid name, and a different one on the next try", async () => {
    const cookie = await signedInFarm();
    const seq = createApp(() => NOW, picks(0, 0, 0, 1, 1, 1));
    const first = (await (await call(seq, "POST", "/api/character/name", cookie)).json()) as { userName: string };
    const second = (await (await call(seq, "POST", "/api/character/name", cookie)).json()) as { userName: string };
    expect(first.userName).toBe("AmberAcorn1");
    expect(second.userName).toBe("BreezyBadger2");
    expect(isValidName(first.userName)).toBe(true);
  });

  it("skips names that are already used (any case)", async () => {
    await call(app, "POST", "/api/character", await signedInFarm(), { userName: "DapperClover4", iconId: "fox" });
    // Dapper=7, Clover=9, 4 -> taken; then Dapper Clover 5 -> free
    const seq = createApp(() => NOW, picks(7, 9, 3, 7, 9, 4));
    const res = (await (await call(seq, "POST", "/api/character/name", await signedInFarm())).json()) as { userName: string };
    expect(res.userName).toBe("DapperClover5");
  });

  it("gives up with 503 after the set number of tries", async () => {
    await call(app, "POST", "/api/character", await signedInFarm(), { userName: "AmberAcorn1", iconId: "fox" });
    let tries = 0;
    const stuck = createApp(() => NOW, () => {
      tries++;
      return 0;
    });
    const res = await call(stuck, "POST", "/api/character/name", await signedInFarm());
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

describe("AC-5: saving", () => {
  it("stores the character with a lower-case key and returns it", async () => {
    const cookie = await signedInFarm();
    const res = await call(app, "POST", "/api/character", cookie, { userName: "MistyMaple300", iconId: "plague-doctor" });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ character: { userName: "MistyMaple300", iconId: "plague-doctor" } });
    const row = await env.DB.prepare("select user_name, user_name_key, icon_id, created_at from characters where user_name = ?")
      .bind("MistyMaple300")
      .first();
    expect(row).toEqual({ user_name: "MistyMaple300", user_name_key: "mistymaple300", icon_id: "plague-doctor", created_at: NOW });
  });
});

describe("AC-6: the server rejects bad input", () => {
  it("wrong shape, unlisted words, unknown icon, missing fields, not JSON", async () => {
    const cookie = await signedInFarm();
    const bad = [
      { userName: "Jenny Smith", iconId: "fox" },
      { userName: "GrumpyPeach4", iconId: "fox" },
      { userName: "SunnyPeach1000", iconId: "fox" },
      { userName: "SunnyPeach4", iconId: "mermaid" },
      { userName: "SunnyPeach4" },
      { iconId: "fox" },
      { userName: 42, iconId: "fox" },
      "not json",
    ];
    for (const body of bad) expect((await call(app, "POST", "/api/character", cookie, body)).status, JSON.stringify(body)).toBe(400);
    expect(await (await call(app, "GET", "/api/character", cookie)).json()).toEqual({ character: null });
  });
});

describe("AC-7: a name someone else saved first", () => {
  it("answers 409 with a fresh suggestion, ignoring case", async () => {
    await call(app, "POST", "/api/character", await signedInFarm(), { userName: "JollyRobin12", iconId: "fox" });
    const seq = createApp(() => NOW, picks(19, 32, 0));
    const res = await call(seq, "POST", "/api/character", await signedInFarm(), { userName: "JollyRobin12", iconId: "ghost" });
    expect(res.status).toBe(409);
    const body = (await res.json()) as { error: string; suggestion: string };
    expect(body.error).toBe("Name taken");
    expect(body.suggestion).toBe("MerryRobin1");
    // Same name in different case is also taken (spec rule 2).
    await call(app, "POST", "/api/character", await signedInFarm(), { userName: "LuckyLamb9", iconId: "fox" });
    const lower = await call(app, "POST", "/api/character", await signedInFarm(), { userName: "LuckyLamb9", iconId: "fox" });
    expect(lower.status).toBe(409);
  });
});

describe("AC-8: one character per farm", () => {
  it("refuses a second save", async () => {
    const cookie = await signedInFarm();
    await call(app, "POST", "/api/character", cookie, { userName: "TidyTulip5", iconId: "fox" });
    const again = await call(app, "POST", "/api/character", cookie, { userName: "TidyTurnip6", iconId: "frog" });
    expect(again.status).toBe(409);
    expect(await again.json()).toEqual({ error: "Character already exists" });
  });

  it("refuses the loser of two saves sent at the same moment", async () => {
    const cookie = await signedInFarm();
    const [a, b] = await Promise.all([
      call(app, "POST", "/api/character", cookie, { userName: "WittyWillow8", iconId: "fox" }),
      call(app, "POST", "/api/character", cookie, { userName: "ZestyWillow8", iconId: "frog" }),
    ]);
    expect([a.status, b.status].sort()).toEqual([200, 409]);
    const count = await env.DB.prepare("select count(*) as n from characters where user_name in ('WittyWillow8','ZestyWillow8')").first();
    expect(count).toEqual({ n: 1 });
  });
});

describe("AC-5 (data): no personal data", () => {
  it("characters has only the spec's columns", async () => {
    const cols = (await env.DB.prepare("select name from pragma_table_info('characters') order by cid").all<{ name: string }>()).results;
    expect(cols.map((c) => c.name)).toEqual(["farm_id", "user_name", "user_name_key", "icon_id", "created_at"]);
  });
});
