import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { isValidFarmName } from "../../src/game/farm";
import { createApp } from "../../src/index";
import { NOW, call, picks, signedInFarm } from "../helpers/session";

// Covers docs/design/player.md (server side).

const app = createApp(() => NOW);

describe("BE-23: every farm route needs a session", () => {
  it("answers 401 without one", async () => {
    expect((await call(app, "GET", "/api/v1/me/farm")).status).toBe(401);
    expect((await call(app, "GET", "/api/v1/me/farm/name-suggestion")).status).toBe(401);
    expect((await call(app, "POST", "/api/v1/me/farm", undefined, { name: "Bramble Farm", iconId: "cottage" })).status).toBe(401);
  });
});

describe("PLAYER-1: is the farm set up?", () => {
  it("is null before saving and the profile after", async () => {
    const cookie = await signedInFarm();
    expect(await (await call(app, "GET", "/api/v1/me/farm", cookie)).json()).toEqual({ farm: null });
    await call(app, "POST", "/api/v1/me/farm", cookie, { name: "Juniper Ranch", iconId: "swamp-hut" });
    expect(await (await call(app, "GET", "/api/v1/me/farm", cookie)).json()).toEqual({ farm: { name: "Juniper Ranch", iconId: "swamp-hut" } });
  });
});

describe("PLAYER-6: name suggestions", () => {
  it("gives a valid name, and the next random one on each call", async () => {
    const cookie = await signedInFarm();
    const seq = createApp(() => NOW, picks(59, 7, 58, 6));
    const first = (await (await call(seq, "GET", "/api/v1/me/farm/name-suggestion", cookie)).json()) as { name: string };
    const second = (await (await call(seq, "GET", "/api/v1/me/farm/name-suggestion", cookie)).json()) as { name: string };
    expect(first.name).toBe("Yarrow Grove");
    expect(second.name).toBe("Wren Hollow");
    expect(isValidFarmName(first.name)).toBe(true);
  });

  it("docs/design/player.md: skips a name another farm has", async () => {
    await call(app, "POST", "/api/v1/me/farm", await signedInFarm(), { name: "Sage Fields", iconId: "cottage" });
    const seq = createApp(() => NOW, picks(46, 5, 48, 5)); // Sage Fields (taken), then Starling Fields
    const answer = (await (await call(seq, "GET", "/api/v1/me/farm/name-suggestion", await signedInFarm())).json()) as { name: string };
    expect(answer.name).toBe("Starling Fields");
  });

  it("docs/design/player.md: gives the last try when every try is taken", async () => {
    await call(app, "POST", "/api/v1/me/farm", await signedInFarm(), { name: "Rose Gardens", iconId: "cottage" });
    const seq = createApp(() => NOW, picks(43, 4));
    const answer = (await (await call(seq, "GET", "/api/v1/me/farm/name-suggestion", await signedInFarm())).json()) as { name: string };
    expect(answer.name).toBe("Rose Gardens");
  });
});

describe("PLAYER-2: saving", () => {
  it("stores the name and icon; since docs/design/player.md no two farms share a name, ignoring capitals", async () => {
    const res = await call(app, "POST", "/api/v1/me/farm", await signedInFarm(), { name: "Pebble Hollow", iconId: "desert-oasis" });
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ farm: { name: "Pebble Hollow", iconId: "desert-oasis" } });
    const again = await call(app, "POST", "/api/v1/me/farm", await signedInFarm(), { name: "pebble  HOLLOW ", iconId: "cottage" });
    expect(again.status).toBe(409);
    expect(((await again.json()) as { error: { code: string } }).error.code).toBe("name_taken");
    const count = await env.DB.prepare("select count(*) as n from farm_profiles where name_key = 'pebble hollow'").first();
    expect(count).toEqual({ n: 1 });
  });
});

describe("PLAYER-3, PLAYER-4: the server rejects bad input and a second setup", () => {
  it("names that break docs/design/player.md's rules, unknown icons, missing fields, not JSON", async () => {
    const cookie = await signedInFarm();
    const bad = [
      { name: "Ab", iconId: "cottage" },
      { name: "Farm!", iconId: "cottage" },
      { name: "  -- ''  ", iconId: "cottage" },
      { name: "Bramble Farm", iconId: "castle" },
      { name: "Bramble Farm" },
      { iconId: "cottage" },
      { name: 5, iconId: "cottage" },
      "not json",
    ];
    for (const body of bad) expect((await call(app, "POST", "/api/v1/me/farm", cookie, body)).status, JSON.stringify(body)).toBe(400);
    expect(await (await call(app, "GET", "/api/v1/me/farm", cookie)).json()).toEqual({ farm: null });
  });

  it("refuses a second setup, also when two arrive at once", async () => {
    const cookie = await signedInFarm();
    await call(app, "POST", "/api/v1/me/farm", cookie, { name: "Oak Acres", iconId: "cottage" });
    const again = await call(app, "POST", "/api/v1/me/farm", cookie, { name: "Pine Grove", iconId: "tech-dome" });
    expect(again.status).toBe(409);
    expect(await again.json()).toEqual({ error: { code: "already_exists", message: "Farm already set up" } });

    const racing = await signedInFarm();
    const [a, b] = await Promise.all([
      call(app, "POST", "/api/v1/me/farm", racing, { name: "Wren Fields", iconId: "cottage" }),
      call(app, "POST", "/api/v1/me/farm", racing, { name: "Wren Gardens", iconId: "cottage" }),
    ]);
    expect([a.status, b.status].sort()).toEqual([201, 409]);
  });

  it("farm_profiles has only the spec's columns", async () => {
    const cols = (await env.DB.prepare("select name from pragma_table_info('farm_profiles') order by cid").all<{ name: string }>()).results;
    expect(cols.map((c) => c.name)).toEqual(["farm_id", "name", "icon_id", "created_at", "name_key"]); // name_key: docs/design/player.md
  });
});
