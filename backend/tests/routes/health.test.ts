import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import app from "../../src/index";

describe("BE-1: GET /api/v1/health", () => {
  it("reports ok and a working database", async () => {
    const res = await app.request("/api/v1/health", {}, env);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, db: true });
  });
});

describe("BE-1: unknown API routes", () => {
  it("return a JSON 404", async () => {
    const res = await app.request("/api/nope", {}, env);
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: { code: "not_found", message: "Not found" } });
  });
});

describe("BE-13: test database", () => {
  it("has the schema from the migrations applied, without the old placeholders", async () => {
    const { results } = await env.DB.prepare(
      "select name from sqlite_master where type = 'table' and name not like '\\_%' escape '\\' and name not in ('d1_migrations','sqlite_sequence') order by name",
    ).all<{ name: string }>();
    expect(results.map((r) => r.name)).toEqual([
      "admin_log", // docs/design/admin.md
      "admins", // docs/design/admin.md
      "alchemy_stands", // docs/design/alchemy.md
      "aquarium_fish", // docs/design/aquarium.md
      "aquariums", // docs/design/aquarium.md
      "auth_challenges",
      "battles", // docs/design/combat.md
      "blackjack_hands", // docs/design/casino.md
      "bonfires", // docs/design/bonfire.md
      "characters",
      "chickens", // docs/design/animals.md
      "community_gifts", // docs/design/community.md
      "community_weeks", // docs/design/community.md
      "coop_troughs", // docs/design/animals.md
      "cows", // docs/design/animals.md
      "creameries", // docs/design/creameries.md
      "delves", // docs/design/delving.md
      "dogs", // docs/design/dogs.md
      "farm_profiles",
      "farms",
      "field_slots", // docs/design/farming.md
      "fish_catches", // docs/design/fishing.md
      "gift_tools", // docs/design/guilds.md
      "gifts",
      "guild_chest", // docs/design/guilds.md
      "guild_chest_tools", // docs/design/guilds.md
      "guild_members", // docs/design/guilds.md
      "guilds", // docs/design/guilds.md
      "hay_runs", // docs/design/hay-there.md
      "inventory",
      "job_boards", // docs/design/news-board.md
      "jobs", // docs/design/news-board.md
      "kitchens", // docs/design/kitchen.md
      "magic_tables", // docs/design/magic.md
      "mail", // docs/design/community.md
      "mine_bosses", // docs/design/mine-bosses.md
      "mini_rounds", // docs/design/mini-games.md
      "passkeys",
      "plot_slots", // docs/design/farming.md
      "room_seats", // docs/design/rooms.md
      "sessions",
      "skills", // docs/design/skills.md
      "smelters", // docs/design/smelters.md
      "solitaire_games", // docs/design/casino.md
      "solitaire_wins", // docs/ux/solitaire.md
      "stages", // docs/design/stages.md
      "tool_picks", // docs/design/skills.md
      "tools", // docs/design/skills.md
      "town_hearts", // docs/design/news-board.md
      "troughs", // docs/design/animals.md
      "workbenches", // docs/design/crafting.md
    ]);
  });
});
