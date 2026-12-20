import { describe, expect, it } from "vitest";
import { createApp } from "../../src/index";
import { NOW, call, signedInFarm } from "../helpers/session";

// Covers docs/design/player.md (server side): the rename takes the picture too.

const app = createApp(() => NOW);

describe("PLAYER-8: editing the farm", () => {
  it("changes the name and picture together; the picture is optional; a bad one is 400", async () => {
    const cookie = await signedInFarm();
    await call(app, "POST", "/api/v1/me/farm", cookie, { name: "Old Orchard", iconId: "cottage" });
    const both = await call(app, "PATCH", "/api/v1/me/farm", cookie, { name: "New Orchard", iconId: "swamp-hut" });
    expect(await both.json()).toEqual({ farm: { name: "New Orchard", iconId: "swamp-hut" } });
    const nameOnly = await call(app, "PATCH", "/api/v1/me/farm", cookie, { name: "Newer Orchard" });
    expect(await nameOnly.json()).toEqual({ farm: { name: "Newer Orchard", iconId: "swamp-hut" } });
    const bad = await call(app, "PATCH", "/api/v1/me/farm", cookie, { name: "Newer Orchard", iconId: "castle" });
    expect(bad.status).toBe(400);
    expect(((await bad.json()) as { error: { code: string } }).error.code).toBe("invalid_icon");
    expect(await (await call(app, "GET", "/api/v1/me/farm", cookie)).json()).toEqual({ farm: { name: "Newer Orchard", iconId: "swamp-hut" } });
  });
});
