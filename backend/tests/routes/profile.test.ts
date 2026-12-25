import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { createApp } from "../../src/index";
import { NOW, call, picks, signedInFarm } from "../helpers/session";

/** A fresh character's energy and health, docs/design/player.md. */
const FULL = { energy: { current: 1000, max: 1000 }, health: { current: 10, max: 10 } };
/** Spring 01, Year 01, docs/design/time.md. */
const START = { dayCount: 0, year: 1, month: "sprong", day: 1 };

// Covers docs/design/account.md (server side): PATCH /api/v1/me/character.

const app = createApp(() => NOW);
const PATH = "/api/v1/me/character";

async function withCharacter(userName: string, iconId = "fox") {
  const cookie = await signedInFarm();
  expect((await call(app, "POST", PATH, cookie, { userName, iconId })).status).toBe(201);
  return cookie;
}

describe("ACCOUNT-7: saving changes", () => {
  it("changes the name and the icon", async () => {
    const cookie = await withCharacter("SunnyPeach42");
    const res = await call(app, "PATCH", PATH, cookie, { userName: "MossyBadger817", iconId: "frog" });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ character: { userName: "MossyBadger817", iconId: "frog", stats: FULL, date: START, level: 1, levelProgress: { sum: 6, next: 10 } } });
    expect(await (await call(app, "GET", PATH, cookie)).json()).toEqual({ character: { userName: "MossyBadger817", iconId: "frog", stats: FULL, date: START, level: 1, levelProgress: { sum: 6, next: 10 } } });
  });

  it("can change only the icon (keeping your own name is allowed)", async () => {
    const cookie = await withCharacter("CozyOtter7");
    const res = await call(app, "PATCH", PATH, cookie, { userName: "CozyOtter7", iconId: "ghost" });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ character: { userName: "CozyOtter7", iconId: "ghost", stats: FULL, date: START, level: 1, levelProgress: { sum: 6, next: 10 } } });
  });

  it("frees the old name for others, and keeps the inventory", async () => {
    const cookie = await withCharacter("JollyRobin12");
    await call(app, "PATCH", PATH, cookie, { userName: "JollyRobin13", iconId: "fox" });
    expect((await call(app, "POST", PATH, await signedInFarm(), { userName: "JollyRobin12", iconId: "frog" })).status).toBe(201);
    expect(await (await call(app, "GET", "/api/v1/me/inventory", cookie)).json()).toEqual({ items: [], tools: [] }); // docs/design/town.md: starts empty
  });

  it("stores the lower-case key with the new name", async () => {
    const cookie = await withCharacter("TidyTulip5");
    await call(app, "PATCH", PATH, cookie, { userName: "TidyTurnip6", iconId: "fox" });
    const row = await env.DB.prepare("select user_name_key from characters where user_name = 'TidyTurnip6'").first();
    expect(row).toEqual({ user_name_key: "tidyturnip6" });
  });
});

describe("ACCOUNT-8: the server rejects bad changes", () => {
  it("bad name, unknown icon, missing fields, not JSON", async () => {
    const cookie = await withCharacter("WittyWillow8");
    const codeOf = async (body: unknown) => {
      const res = await call(app, "PATCH", PATH, cookie, body);
      expect(res.status).toBe(400);
      return ((await res.json()) as { error: { code: string } }).error.code;
    };
    expect(await codeOf({ userName: "Jenny!", iconId: "fox" })).toBe("invalid_name"); // docs/design/player.md
    expect(await codeOf({ userName: "WittyWillow8", iconId: "mermaid" })).toBe("invalid_icon");
    expect(await codeOf({ iconId: "fox" })).toBe("invalid_name");
    expect(await codeOf("not json")).toBe("bad_request");
    expect(await (await call(app, "GET", PATH, cookie)).json()).toEqual({ character: { userName: "WittyWillow8", iconId: "fox", stats: FULL, date: START, level: 1, levelProgress: { sum: 6, next: 10 } } });
  });

  it("a name someone else has: 409 name_taken with a fresh suggestion, nothing changes", async () => {
    await withCharacter("ZestyWillow9");
    const cookie = await withCharacter("BrightBee3");
    const seq = createApp(() => NOW, picks(0, 0, 0));
    const res = await call(seq, "PATCH", PATH, cookie, { userName: "zestywillow9".replace("z", "Z").replace("w", "W"), iconId: "frog" });
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: { code: "name_taken", message: "That name is taken", suggestion: "AmberAcorn1" } });
    expect(await (await call(app, "GET", PATH, cookie)).json()).toEqual({ character: { userName: "BrightBee3", iconId: "fox", stats: FULL, date: START, level: 1, levelProgress: { sum: 6, next: 10 } } });
  });

  it("no character yet: 404 not_found; no session: 401", async () => {
    const cookie = await signedInFarm();
    const res = await call(app, "PATCH", PATH, cookie, { userName: "CalmCalf2", iconId: "fox" });
    expect(res.status).toBe(404);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe("not_found");
    expect((await call(app, "PATCH", PATH, undefined, { userName: "CalmCalf2", iconId: "fox" })).status).toBe(401);
  });
});
