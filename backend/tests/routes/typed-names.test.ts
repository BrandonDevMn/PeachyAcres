import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { createApp } from "../../src/index";
import { NOW, call, signedInFarm } from "../helpers/session";

// Covers docs/design/player.md (server side).

const app = createApp(() => NOW);
const json = async (res: Response) => (await res.json()) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any -- answers are checked field by field

describe("PLAYER-4, PLAYER-5: character names", () => {
  it("any name that fits; saved cleaned", async () => {
    const cookie = await signedInFarm();
    const res = await call(app, "POST", "/api/v1/me/character", cookie, { userName: "  Zoë   the Brave ", iconId: "fox" });
    expect(res.status).toBe(201);
    expect((await json(res)).character.userName).toBe("Zoë the Brave");
  });

  it("refusals say what's wrong", async () => {
    const cookie = await signedInFarm();
    const said = async (userName: unknown) => (await json(await call(app, "POST", "/api/v1/me/character", cookie, { userName, iconId: "fox" }))).error;
    expect(await said("Jo")).toEqual({ code: "invalid_name", message: "3 to 20 characters" });
    expect(await said("Hi!!")).toEqual({ code: "invalid_name", message: "Letters, numbers, spaces, - and ' only" });
    expect(await said("Shit Lord")).toEqual({ code: "invalid_name", message: "Please pick a different name" });
    expect(await said(7)).toEqual({ code: "invalid_name", message: "3 to 20 characters" });
  });

  it("unique ignoring capitals and spacing; your own name counts as free on Profile", async () => {
    const first = await signedInFarm();
    await call(app, "POST", "/api/v1/me/character", first, { userName: "Captain Carrot", iconId: "fox" });
    const taken = await json(await call(app, "POST", "/api/v1/me/character", await signedInFarm(), { userName: "captain   CARROT", iconId: "fox" }));
    expect(taken.error).toMatchObject({ code: "name_taken", message: "That name is taken" });
    const same = await call(app, "PATCH", "/api/v1/me/character", first, { userName: "Captain Carrot", iconId: "frog" });
    expect(same.status).toBe(200);
    const renamed = await json(await call(app, "PATCH", "/api/v1/me/character", first, { userName: "Major Turnip", iconId: "frog" }));
    expect(renamed.character).toMatchObject({ userName: "Major Turnip", iconId: "frog" });
  });
});

describe("PLAYER-4, PLAYER-5: farm names", () => {
  async function withFarm(name: string) {
    const cookie = await signedInFarm();
    expect((await call(app, "POST", "/api/v1/me/farm", cookie, { name, iconId: "cottage" })).status).toBe(201);
    return cookie;
  }

  it("any name that fits; unique ignoring capitals", async () => {
    const cookie = await withFarm("Jenny's   Place ");
    expect(await json(await call(app, "GET", "/api/v1/me/farm", cookie))).toEqual({ farm: { name: "Jenny's Place", iconId: "cottage" } });
    const again = await json(await call(app, "POST", "/api/v1/me/farm", await signedInFarm(), { name: "JENNY'S PLACE", iconId: "cottage" }));
    expect(again.error).toMatchObject({ code: "name_taken", message: "That name is taken", suggestion: expect.any(String) });
  });

  it("renaming on Profile: checked, unique, your own name is free", async () => {
    const cookie = await withFarm("Moonlit Meadow");
    await withFarm("Sunny Side");
    const rename = (name: unknown) => call(app, "PATCH", "/api/v1/me/farm", cookie, { name });
    expect((await json(await rename("Starry Vale"))).farm).toEqual({ name: "Starry Vale", iconId: "cottage" });
    expect((await json(await rename("starry vale"))).farm.name).toBe("starry vale");
    const taken = await rename("Sunny Side");
    expect(taken.status).toBe(409);
    expect((await json(taken)).error.code).toBe("name_taken");
    expect((await json(await rename("No"))).error).toEqual({ code: "invalid_name", message: "3 to 20 characters" });
    expect((await call(app, "PATCH", "/api/v1/me/farm", cookie, "nope")).status).toBe(400);
    const key = await env.DB.prepare("select name_key from farm_profiles where name = 'starry vale'").first<{ name_key: string }>();
    expect(key!.name_key).toBe("starry vale");
  });

  it("renaming before setup is 404", async () => {
    expect((await call(app, "PATCH", "/api/v1/me/farm", await signedInFarm(), { name: "Lonely Lot" })).status).toBe(404);
  });
});
