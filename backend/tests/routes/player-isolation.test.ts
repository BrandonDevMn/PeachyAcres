import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { hashToken } from "../../src/auth/session";
import { isOwnOrigin } from "../../src/http/same-site";
import { createApp } from "../../src/index";
import { NOW, call, signedInFarm } from "../helpers/session";

// docs/tech/backend.md, "Players are kept apart" (BE-11, BE-12, BE-14).

const app = createApp(() => NOW); // real randomness, so generated names never collide

type Player = { cookie: string; farmId: string; userName: string; farmName: string };
let made = 0;
let renames = 0;

async function farmIdOf(cookie: string): Promise<string> {
  const hash = await hashToken(cookie.split("=")[1]!);
  const row = await env.DB.prepare("select farm_id from sessions where token_hash = ?").bind(hash).first<{ farm_id: string }>();
  return row!.farm_id;
}

/** A player with as much as the test needs: nothing, a character, or a character and a farm. */
async function player(level: "bare" | "character" | "full"): Promise<Player> {
  const cookie = await signedInFarm();
  const farmId = await farmIdOf(cookie);
  // Names end in 1 to 999 (docs/design/player.md); these numbers aren't used by other test files.
  const userName = `BrightBee${300 + ++made}`;
  const farmName = (await (await call(app, "GET", "/api/v1/me/farm/name-suggestion", cookie)).json()) as { name: string };
  if (level !== "bare") {
    expect((await call(app, "POST", "/api/v1/me/character", cookie, { userName, iconId: "fox" })).status).toBe(201);
    await env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?, 'trout', 4), (?, 'stone', 3), (?, 'strawberry-seeds', 2), (?, 'watering-can', 1)").bind(farmId, farmId, farmId, farmId).run();
    // A growing crop and a ripe one (docs/design/farming.md).
    await env.DB.batch([
      env.DB.prepare("insert into field_slots (farm_id, slot, crop, planted_day, watered_days, last_watered_day) values (?, 2, 'strawberry', 0, 10, 4)").bind(farmId),
      env.DB.prepare("insert into field_slots (farm_id, slot, crop, planted_day, watered_days, last_watered_day) values (?, 3, 'strawberry', 0, 2, 3)").bind(farmId),
    ]);
    await env.DB.prepare("update characters set energy = 70, day_count = 5 where farm_id = ?").bind(farmId).run();
    // docs/design/community.md: a gift this week and a medal letter.
    await env.DB.batch([
      env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?, 'oak-wood', 2)").bind(farmId),
      env.DB.prepare("insert into community_gifts (id, week_start, farm_id, quantity, created_at) values (?, 0, ?, 1, 0)").bind(`gift-${farmId}`, farmId),
      env.DB.prepare("insert into mail (id, farm_id, week_start, place, item_id, quantity, created_at) values (?, ?, 0, 1, 'gold-medal-1', 1, 0)").bind(`letter-${farmId}`, farmId),
      // docs/design/animals.md: a barn with a cow, and a milk pail.
      env.DB.prepare("update characters set barns = 1 where farm_id = ?").bind(farmId),
      env.DB.prepare("insert into cows (id, farm_id, barn, stall, name, created_at) values (?, ?, 1, 1, 'Bessie', 0)").bind(`cow-${farmId}`, farmId),
      env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?, 'milk-pail', 1)").bind(farmId),
      // docs/design/animals.md: a coop with a chicken.
      env.DB.prepare("update characters set coops = 1 where farm_id = ?").bind(farmId),
      env.DB.prepare("insert into gifts (id, farm_id, from_name, item_id, quantity, created_at) values (?, ?, 'Pal', 'trout', 3, 0)").bind(`gift-${farmId}`, farmId),
      // docs/design/guilds.md: their own guild. Only its members may see it (GUILD-3).
      env.DB.prepare("insert into guilds (id, name, code, master_farm_id, created_at) values (?, ?, ?, ?, 0)").bind(`guild-${farmId}`, `Guild of ${userName}`, `CODE-${farmId}`, farmId),
      env.DB.prepare("insert into guild_members (id, guild_id, farm_id, joined_at) values (?, ?, ?, 0)").bind(`member-${farmId}`, `guild-${farmId}`, farmId),
      // docs/design/news-board.md: a job they can finish, and a heart.
      env.DB.prepare("insert into job_boards (farm_id, filled_day, posted) values (?, 5, 1)").bind(farmId),
      env.DB.prepare("insert into jobs (id, farm_id, number, person, item_id, quantity, pay, posted_day) values (?, ?, 0, 'gill', 'trout', 4, 40, 5)").bind(`job-${farmId}`, farmId),
      env.DB.prepare("insert into town_hearts (farm_id, person, hearts) values (?, 'gill', 3)").bind(farmId),
      env.DB.prepare("insert into stages (farm_id, skill, season, catches) values (?, 'fishing', 0, 7)").bind(farmId),
      env.DB.prepare("insert into delves (farm_id, cleared) values (?, 4)").bind(farmId),
      env.DB.prepare("insert into mine_bosses (farm_id, cleared) values (?, 10)").bind(farmId),
      env.DB.prepare("insert into solitaire_games (farm_id, id, created_at) values (?, ?, 0)").bind(farmId, `solitaire-${farmId}`),
      env.DB.prepare("insert into workbenches (farm_id, id, built_at) values (?, ?, 0)").bind(farmId, `bench-${farmId}`),
      env.DB.prepare("insert into kitchens (farm_id, id, built_at) values (?, ?, 0)").bind(farmId, `kitchen-${farmId}`),
      env.DB.prepare("insert into smelters (farm_id, number, ore, loaded_day) values (?1, 1, null, null), (?1, 2, 'iron-ore', 0)").bind(farmId),
      env.DB.prepare("insert into creameries (farm_id, number, making, loaded_day) values (?1, 1, null, null), (?1, 2, 'cheese', 0)").bind(farmId),
      env.DB.prepare("insert into alchemy_stands (farm_id, number, making, loaded_day) values (?1, 1, null, null), (?1, 2, 'health-potion', 0)").bind(farmId),
      env.DB.prepare("insert into magic_tables (farm_id, id, built_at) values (?1, ?1 || '-table', 0)").bind(farmId),
      env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?1, 'glass-bottle', 3), (?1, 'paper', 3), (?1, 'efficiency-1', 1), (?1, 'iron-axe', 1)").bind(farmId),
      env.DB.prepare("insert into aquariums (farm_id, number, id, built_at) values (?, 1, ?, 0)").bind(farmId, `tank-${farmId}`),
      env.DB.prepare("insert into fish_catches (farm_id, item_id, caught) values (?, 'trout', 4)").bind(farmId),
      env.DB.prepare("insert into solitaire_wins (farm_id, game_id) values (?1, ?1 || '-won')").bind(farmId),
      env.DB.prepare("insert into bonfires (farm_id, id, built_at) values (?1, ?1 || '-fire', 0)").bind(farmId),
      env.DB.prepare("insert into aquarium_fish (id, farm_id, tank, item_id, added_at) values (?1 || '-fish', ?1, 1, 'trout', 0)").bind(farmId),
      env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?1, 'coal', 3), (?1, 'egg', 3), (?1, 'milk', 3), (?1, 'iron-ore', 3), (?1, 'scrambled-eggs', 3)").bind(farmId),
      env.DB.prepare("insert into hay_runs (farm_id, id, started_at) values (?, ?, 0)").bind(farmId, `hay-${farmId}`),
      env.DB.prepare("insert into mini_rounds (farm_id, id, skill, stage, finds, started_at) values (?1, ?1 || '-round', 'mining', 1, '[{\"go\":0,\"itemId\":\"stone\"}]', 0)").bind(farmId),
      // docs/design/rooms.md: a room of their own, letting friends in.
      env.DB.prepare("insert into room_seats (farm_id, id, code, host, build, open_until, expires_at, offer, details_at) values (?1, ?1 || '-seat', ?1, 1, 'dev', ?2, ?2, 'secret-details', ?3)").bind(farmId, NOW + 9e6, NOW),
      env.DB.prepare("insert into chickens (id, farm_id, coop, nest, name, created_at) values (?, ?, 1, 1, 'Nugget', 0)").bind(`hen-${farmId}`, farmId),
    ]);
  }
  if (level === "full") {
    // Suggested names are random, so now and then two players draw the same one: take the server's next suggestion.
    let farm = await call(app, "POST", "/api/v1/me/farm", cookie, { name: farmName.name, iconId: "cottage" });
    for (let tries = 0; farm.status === 409 && tries < 5; tries++) {
      farmName.name = ((await farm.json()) as { error: { suggestion: string } }).error.suggestion;
      farm = await call(app, "POST", "/api/v1/me/farm", cookie, { name: farmName.name, iconId: "cottage" });
    }
    expect(farm.status).toBe(201);
    // docs/design/skills.md: a used tool of their own, in use.
    await env.DB.batch([
      env.DB.prepare("insert into tools (id, farm_id, item_id, uses_left) values (?1 || '-pick', ?1, 'pickaxe', 40)").bind(farmId),
      env.DB.prepare("insert into tool_picks (farm_id, kind, item_id, tool_id) values (?1, 'pickaxe', 'pickaxe', ?1 || '-pick')").bind(farmId),
    ]);
  }
  return { cookie, farmId, userName, farmName: farmName.name };
}

const TABLES = ["farms", "passkeys", "sessions", "auth_challenges", "characters", "farm_profiles", "inventory", "field_slots", "community_gifts", "mail", "gifts", "plot_slots", "cows", "troughs", "chickens", "coop_troughs", "skills", "blackjack_hands", "solitaire_games", "solitaire_wins", "hay_runs", "mini_rounds", "workbenches", "kitchens", "smelters", "creameries", "alchemy_stands", "magic_tables", "aquariums", "aquarium_fish", "bonfires", "fish_catches", "dogs", "guilds", "guild_members", "job_boards", "jobs", "town_hearts", "stages", "delves", "mine_bosses", "tools", "tool_picks", "room_seats"] as const;

/** Every row of a player's, in every table that has one. */
async function rowsOf(farmId: string) {
  const out: Record<string, unknown[]> = {};
  for (const table of TABLES) {
    const column = table === "farms" ? "id" : table === "guilds" ? "master_farm_id" : "farm_id";
    out[table] = (await env.DB.prepare(`select * from ${table} where ${column} = ? order by 1, 2`).bind(farmId).all()).results;
  }
  return out;
}

type Case = {
  method: string;
  path: string;
  /** How much of a player A is before the call. */
  a: "bare" | "character" | "full";
  /** The request body; B's farm id is added to it, to show it is ignored. */
  body?: (a: Player, b: Player) => Record<string, unknown>;
};

/** Every endpoint under /api/v1/me, with a call that would hurt B if isolation were broken. */
const CASES: Case[] = [
  { method: "GET", path: "/api/v1/me", a: "full" },
  { method: "DELETE", path: "/api/v1/me", a: "full" },
  { method: "GET", path: "/api/v1/me/character", a: "full" },
  { method: "GET", path: "/api/v1/me/character/name-suggestion", a: "full" },
  { method: "POST", path: "/api/v1/me/character", a: "bare", body: () => ({ userName: `BrightBee${300 + ++made}`, iconId: "frog" }) },
  // Renaming to B's own name: refused (409), and B keeps it.
  { method: "PATCH", path: "/api/v1/me/character", a: "full", body: (_a, b) => ({ userName: b.userName, iconId: "ghost" }) },
  { method: "PUT", path: "/api/v1/me/character/avatar", a: "full", body: () => ({ skin: "deep", hair: "pink", eyes: "blue" }) }, // AVATAR-7
  { method: "GET", path: "/api/v1/me/farm", a: "full" },
  { method: "GET", path: "/api/v1/me/farm/name-suggestion", a: "full" },
  // Farm names aren't unique (docs/design/player.md), so A uses its own; B's farm must stay as it was.
  { method: "POST", path: "/api/v1/me/farm", a: "character", body: (a) => ({ name: a.farmName, iconId: "cottage" }) },
  { method: "GET", path: "/api/v1/me/inventory", a: "full" },
  { method: "GET", path: "/api/v1/me/fish", a: "full" }, // docs/design/fishing.md FISH-10
  { method: "POST", path: "/api/v1/me/fishing/casts", a: "full", body: () => ({ spotId: "puddlewick-pond" }) },
  { method: "POST", path: "/api/v1/me/sleep", a: "full" },
  { method: "GET", path: "/api/v1/me/gill", a: "full" },
  { method: "POST", path: "/api/v1/me/gill/sales", a: "full", body: () => ({ itemId: "trout", quantity: 4 }) },
  // docs/design/gathering.md and 026.
  { method: "POST", path: "/api/v1/me/mining/swings", a: "full", body: () => ({ tunnelId: "sproutstone-tunnel" }) },
  { method: "GET", path: "/api/v1/me/rocky", a: "full" },
  { method: "POST", path: "/api/v1/me/rocky/sales", a: "full", body: () => ({ itemId: "stone", quantity: 3 }) },
  // docs/design/town.md. A already has the tool, so these answer 409; B must be untouched either way (the
  // case where A gets a tool is in shop-tools.test.ts).
  { method: "POST", path: "/api/v1/me/gill/purchases", a: "full", body: () => ({ itemId: "fishing-pole" }) },
  { method: "POST", path: "/api/v1/me/rocky/purchases", a: "full", body: () => ({ itemId: "pickaxe" }) },
  // docs/design/farming.md.
  { method: "GET", path: "/api/v1/me/field", a: "full" },
  { method: "POST", path: "/api/v1/me/field/plantings", a: "full", body: () => ({ slot: 1 }) },
  { method: "POST", path: "/api/v1/me/field/waterings", a: "full", body: () => ({}) },
  { method: "POST", path: "/api/v1/me/field/harvests", a: "full", body: () => ({ slot: 2 }) },
  { method: "POST", path: "/api/v1/me/field/all", a: "full", body: () => ({ action: "harvest" }) },
  // docs/design/town.md.
  { method: "GET", path: "/api/v1/me/petunia", a: "full" },
  { method: "POST", path: "/api/v1/me/petunia/sales", a: "full", body: () => ({ itemId: "strawberry", quantity: 1 }) },
  { method: "POST", path: "/api/v1/me/petunia/purchases", a: "full", body: () => ({ itemId: "strawberry-seeds", quantity: 1 }) },
  // Specs 037 and 038.
  { method: "POST", path: "/api/v1/me/foraging/forages", a: "full", body: () => ({ woodlandId: "blossomwood-grove" }) },
  { method: "GET", path: "/api/v1/me/timber", a: "full" },
  { method: "POST", path: "/api/v1/me/timber/sales", a: "full", body: () => ({ itemId: "oak-wood", quantity: 1 }) },
  { method: "POST", path: "/api/v1/me/timber/purchases", a: "full", body: () => ({ itemId: "axe" }) },
  { method: "GET", path: "/api/v1/me/walter", a: "full" },
  { method: "POST", path: "/api/v1/me/walter/sales", a: "full", body: () => ({ itemId: "oak-wood", quantity: 1 }) },
  { method: "POST", path: "/api/v1/me/walter/purchases", a: "full", body: () => ({ itemId: "axe" }) },
  // docs/design/crafting.md: only A's own workbench, materials and energy.
  { method: "GET", path: "/api/v1/me/workbench", a: "full" },
  { method: "POST", path: "/api/v1/me/workbench", a: "full" },
  { method: "POST", path: "/api/v1/me/workbench/crafts", a: "full", body: () => ({ itemId: "stone-pickaxe" }) },
  // docs/design/kitchen.md and smelters.md: the same.
  { method: "GET", path: "/api/v1/me/kitchen", a: "full" },
  { method: "POST", path: "/api/v1/me/kitchen", a: "full" },
  { method: "POST", path: "/api/v1/me/kitchen/crafts", a: "full", body: () => ({ itemId: "scrambled-eggs" }) },
  { method: "POST", path: "/api/v1/me/inventory/meals", a: "full", body: () => ({ itemId: "scrambled-eggs" }) },
  { method: "POST", path: "/api/v1/me/inventory/discards", a: "full", body: () => ({ itemId: "strawberry-seeds", quantity: 1 }) },
  { method: "GET", path: "/api/v1/me/smelters", a: "full" },
  { method: "POST", path: "/api/v1/me/smelters", a: "full", body: () => ({ smelter: 3 }) },
  { method: "POST", path: "/api/v1/me/smelters/loads", a: "full", body: () => ({ ore: "iron-ore", all: true }) },
  { method: "POST", path: "/api/v1/me/smelters/ingots", a: "full", body: () => ({ all: true }) },
  { method: "GET", path: "/api/v1/me/creameries", a: "full" },
  { method: "POST", path: "/api/v1/me/creameries", a: "full", body: () => ({ creamery: 3 }) },
  { method: "POST", path: "/api/v1/me/creameries/loads", a: "full", body: () => ({ makes: "mayonnaise", all: true }) },
  { method: "POST", path: "/api/v1/me/creameries/products", a: "full", body: () => ({ all: true }) },
  // docs/design/alchemy.md and magic.md: only A's own stands, table and tools.
  { method: "GET", path: "/api/v1/me/alchemy", a: "full" },
  { method: "POST", path: "/api/v1/me/alchemy", a: "full", body: () => ({ stand: 3 }) },
  { method: "POST", path: "/api/v1/me/alchemy/loads", a: "full", body: () => ({ makes: "health-potion", all: true }) },
  { method: "POST", path: "/api/v1/me/alchemy/potions", a: "full", body: () => ({ all: true }) },
  { method: "GET", path: "/api/v1/me/magic-table", a: "full" },
  { method: "POST", path: "/api/v1/me/magic-table", a: "full" },
  { method: "POST", path: "/api/v1/me/magic-table/crafts", a: "full", body: () => ({ itemId: "firebolt-scroll" }) },
  { method: "POST", path: "/api/v1/me/magic-table/enchantments", a: "full", body: (_a, b) => ({ rune: "efficiency-1", itemId: "iron-axe", toolId: `${b.farmId}-pick` }) },
  // docs/ux/solitaire.md.
  { method: "POST", path: "/api/v1/me/solitaire/wins", a: "full", body: () => ({ gameId: "a-win" }) },
  // docs/design/bonfire.md.
  { method: "GET", path: "/api/v1/me/bonfire", a: "full" },
  { method: "POST", path: "/api/v1/me/bonfire", a: "full" },
  // docs/design/aquarium.md: only A's own tank and Bag.
  { method: "GET", path: "/api/v1/me/aquarium", a: "full" },
  { method: "POST", path: "/api/v1/me/aquarium", a: "full" },
  { method: "POST", path: "/api/v1/me/aquarium/fish", a: "full", body: () => ({ itemId: "trout" }) },
  { method: "POST", path: "/api/v1/me/aquarium/removals", a: "full", body: () => ({ itemId: "trout" }) },
  // docs/design/town.md.
  { method: "GET", path: "/api/v1/me/marnie", a: "full" },
  { method: "POST", path: "/api/v1/me/marnie/sales", a: "full", body: () => ({ itemId: "bone", quantity: 1 }) },
  { method: "POST", path: "/api/v1/me/marnie/purchases", a: "full", body: () => ({ itemId: "bone" }) },
  // docs/design/combat.md. A has no battle; B's must stay untouched.
  { method: "GET", path: "/api/v1/me/battle", a: "full" },
  // docs/design/mine-bosses.md.
  { method: "POST", path: "/api/v1/me/mining/bosses/fights", a: "full", body: () => ({ boss: "hissy-fitz" }) },
  // docs/design/delving.md.
  { method: "GET", path: "/api/v1/me/delving", a: "full" },
  { method: "POST", path: "/api/v1/me/delving/fights", a: "full", body: () => ({ level: 2 }) },
  // docs/design/animals.md: building a barn spends only A's wood, stone and Peachies.
  { method: "GET", path: "/api/v1/me/barns", a: "full" },
  { method: "POST", path: "/api/v1/me/barns", a: "full", body: () => ({ barn: 1 }) },
  // docs/design/animals.md: Daisy's shop, cows, milking and troughs touch only A's.
  { method: "GET", path: "/api/v1/me/daisy", a: "full" },
  { method: "POST", path: "/api/v1/me/daisy/sales", a: "full", body: () => ({ itemId: "milk", quantity: 1 }) },
  { method: "POST", path: "/api/v1/me/daisy/purchases", a: "full", body: () => ({ itemId: "milk-pail" }) },
  // docs/design/town.md: Taylor's clothes.
  { method: "GET", path: "/api/v1/me/taylor", a: "full" },
  { method: "POST", path: "/api/v1/me/taylor/purchases", a: "full", body: () => ({ itemId: "goggles" }) },
  { method: "POST", path: "/api/v1/me/cows", a: "full" },
  { method: "POST", path: "/api/v1/me/cows/names", a: "full", body: (_a, b) => ({ cowId: `cow-${b.farmId}`, name: "Stolen Cow" }) },
  { method: "POST", path: "/api/v1/me/cows/moves", a: "full", body: (_a, b) => ({ cowId: `cow-${b.farmId}`, barn: 1 }) },
  { method: "POST", path: "/api/v1/me/cows/milkings", a: "full", body: (_a, b) => ({ cowId: `cow-${b.farmId}` }) },
  { method: "POST", path: "/api/v1/me/barns/troughs", a: "full", body: () => ({ barn: 1 }) },
  // docs/design/news-board.md: A's own board; B's job, with A holding enough for it, stays B's.
  { method: "GET", path: "/api/v1/me/jobs", a: "full" },
  { method: "POST", path: "/api/v1/me/jobs/deliveries", a: "full", body: (_a, b) => ({ jobId: `job-${b.farmId}` }) },
  // docs/design/dogs.md: A's dogs and beds only.
  { method: "GET", path: "/api/v1/me/dogs", a: "full" },
  { method: "POST", path: "/api/v1/me/dogs/beds", a: "full", body: () => ({ bed: 1 }) },
  { method: "POST", path: "/api/v1/me/dogs/kennels", a: "full", body: () => ({ kennel: 1 }) },
  { method: "POST", path: "/api/v1/me/dogs", a: "full", body: () => ({ coat: "blenheim" }) },
  { method: "POST", path: "/api/v1/me/dogs/names", a: "full", body: () => ({ dogId: "x", name: "Rex" }) },
  { method: "POST", path: "/api/v1/me/dogs/adventures", a: "full", body: () => ({ all: true }) },
  { method: "POST", path: "/api/v1/me/dogs/troughs", a: "full", body: () => ({ dogId: "x" }) },
  // docs/design/account.md: only A's own farmers (BE-25).
  { method: "DELETE", path: "/api/v1/me/session", a: "full" },
  { method: "GET", path: "/api/v1/me/farmers", a: "full" },
  { method: "POST", path: "/api/v1/me/farmers", a: "full" },
  { method: "POST", path: "/api/v1/me/farmers/switches", a: "full", body: (_a, b) => ({ farmerId: b.farmId }) },
  // docs/design/skills.md: only a tool of A's own can be put in use.
  { method: "POST", path: "/api/v1/me/tools/picks", a: "full", body: (_a, b) => ({ itemId: "pickaxe", toolId: `${b.farmId}-pick` }) },
  // docs/design/stages.md.
  { method: "GET", path: "/api/v1/me/stages", a: "full" },
  // docs/design/casino.md: the casino plays with A's Peachies and A's hand only.
  { method: "POST", path: "/api/v1/me/casino/spins", a: "full" },
  { method: "GET", path: "/api/v1/me/casino/blackjack", a: "full" },
  { method: "POST", path: "/api/v1/me/casino/blackjack", a: "full" },
  { method: "POST", path: "/api/v1/me/casino/blackjack/moves", a: "full", body: () => ({ handId: "x", turn: 0, action: "stand" }) },
  { method: "POST", path: "/api/v1/me/casino/solitaire", a: "full" },
  { method: "POST", path: "/api/v1/me/casino/solitaire/wins", a: "full", body: (_a, b) => ({ gameId: `solitaire-${b.farmId}` }) },
  // docs/design/mini-games.md: only A's own round pays.
  { method: "POST", path: "/api/v1/me/mini-games", a: "full", body: () => ({ skill: "mining" }) },
  { method: "POST", path: "/api/v1/me/mini-games/finishes", a: "full", body: (_a, b) => ({ roundId: `${b.farmId}-round`, kept: [0] }) },
  // docs/design/hay-there.md: only A's own run pays.
  { method: "POST", path: "/api/v1/me/casino/hay-there", a: "full" },
  { method: "POST", path: "/api/v1/me/casino/hay-there/landings", a: "full", body: (_a, b) => ({ runId: `hay-${b.farmId}`, bales: 30 }) },
  // docs/design/skills.md: skills are A's own.
  { method: "GET", path: "/api/v1/me/skills", a: "full" },
  // docs/design/animals.md: coops and chickens touch only A's.
  { method: "GET", path: "/api/v1/me/coops", a: "full" },
  { method: "POST", path: "/api/v1/me/coops", a: "full", body: () => ({ coop: 1 }) },
  { method: "POST", path: "/api/v1/me/coops/troughs", a: "full", body: () => ({ coop: 1 }) },
  { method: "POST", path: "/api/v1/me/chickens", a: "full" },
  { method: "POST", path: "/api/v1/me/chickens/names", a: "full", body: (_a, b) => ({ chickenId: `hen-${b.farmId}`, name: "Stolen Hen" }) },
  { method: "POST", path: "/api/v1/me/chickens/moves", a: "full", body: (_a, b) => ({ chickenId: `hen-${b.farmId}`, coop: 1 }) },
  { method: "POST", path: "/api/v1/me/chickens/gatherings", a: "full", body: (_a, b) => ({ chickenId: `hen-${b.farmId}` }) },
  // docs/design/player.md: renaming A's farm leaves B's alone.
  { method: "PATCH", path: "/api/v1/me/farm", a: "full", body: () => ({ name: `Renamed ${++renames}` }) },
  // docs/design/farming.md: plots. Buying one spends only A's Peachies.
  { method: "GET", path: "/api/v1/me/plots", a: "full" },
  { method: "POST", path: "/api/v1/me/plots", a: "full", body: () => ({ plot: 2 }) },
  // docs/design/community.md: the Community Center and the Mailbox. B's letter must stay B's.
  { method: "GET", path: "/api/v1/me/community", a: "full" },
  { method: "POST", path: "/api/v1/me/community/gifts", a: "full", body: () => ({ quantity: 1 }) },
  { method: "GET", path: "/api/v1/me/mail", a: "full" },
  { method: "POST", path: "/api/v1/me/mail/takes", a: "full", body: (_a, b) => ({ letterId: `letter-${b.farmId}` }) },
  // docs/design/guilds.md: B's guild is out of A's reach (guilds.test.ts covers fellow members).
  { method: "GET", path: "/api/v1/me/guilds", a: "full" },
  { method: "POST", path: "/api/v1/me/guilds", a: "full", body: () => ({ name: "Peach Pals" }) },
  { method: "GET", path: "/api/v1/me/guilds/hall", a: "full" },
  { method: "GET", path: "/api/v1/me/guilds/profile", a: "full" },
  { method: "POST", path: "/api/v1/me/guilds/joins", a: "full", body: () => ({ code: "ABCD-EFGH" }) },
  { method: "POST", path: "/api/v1/me/guilds/leaves", a: "full", body: (_a, b) => ({ guildId: `guild-${b.farmId}` }) },
  { method: "POST", path: "/api/v1/me/guilds/removals", a: "full", body: (_a, b) => ({ guildId: `guild-${b.farmId}`, memberId: `member-${b.farmId}` }) },
  { method: "POST", path: "/api/v1/me/guilds/codes", a: "full", body: (_a, b) => ({ guildId: `guild-${b.farmId}` }) },
  { method: "POST", path: "/api/v1/me/guilds/gifts", a: "full", body: (_a, b) => ({ guildId: `guild-${b.farmId}`, memberId: `member-${b.farmId}`, itemId: "trout", quantity: 1 }) },
  { method: "POST", path: "/api/v1/me/mail/gifts", a: "full", body: (_a, b) => ({ giftId: `gift-${b.farmId}` }) },
  { method: "POST", path: "/api/v1/me/guilds/chest", a: "full", body: (_a, b) => ({ guildId: `guild-${b.farmId}`, move: "put", itemId: "trout", quantity: 1 }) },
  // docs/design/rooms.md: B's room is out of A's reach (rooms.test.ts covers two in one room, BE-26).
  { method: "POST", path: "/api/v1/me/room", a: "full", body: () => ({ build: { commit: "dev", time: null } }) },
  { method: "PUT", path: "/api/v1/me/room", a: "full", body: () => ({ build: { commit: "dev", time: null }, open: true }) },
  { method: "DELETE", path: "/api/v1/me/room", a: "full" },
  { method: "POST", path: "/api/v1/me/room/joins", a: "full", body: () => ({ build: { commit: "dev", time: null }, code: "ABCDEF", offer: "x" }) },
  { method: "PUT", path: "/api/v1/me/room/offer", a: "full", body: () => ({ build: { commit: "dev", time: null }, offer: "x" }) },
  { method: "DELETE", path: "/api/v1/me/room/offer", a: "full" },
  { method: "GET", path: "/api/v1/me/room/answer", a: "full" },
  { method: "GET", path: "/api/v1/me/room/seats", a: "full" },
  { method: "POST", path: "/api/v1/me/room/answers", a: "full", body: (_a, b) => ({ seat: `${b.farmId}-seat`, answer: "x" }) },
  { method: "POST", path: "/api/v1/me/room/kicks", a: "full", body: (_a, b) => ({ seat: `${b.farmId}-seat` }) },
  { method: "POST", path: "/api/v1/me/battle/turns", a: "full", body: () => ({ battleId: "b-battle", turn: 0, requestId: "r1", action: "attack" }) },
];

describe("BE-11, BE-12: player A can't read or change player B", () => {
  it.each(CASES.map((c) => [`${c.method} ${c.path}`, c] as const))("%s", async (_name, { method, path, a: level, body }) => {
    const b = await player("full");
    const a = await player(level);
    const before = await rowsOf(b.farmId);
    const sessionB = (before.sessions![0] as { token_hash: string }).token_hash;
    // B's farm id is slipped into the query and the body: the server must ignore both.
    const res = await call(
      app,
      method,
      `${path}?farmId=${b.farmId}`,
      a.cookie,
      method === "GET" || method === "DELETE" ? undefined : { ...body?.(a, b), farmId: b.farmId, farm_id: b.farmId },
    );
    expect(res.status).toBeLessThan(500);
    const text = await res.text();
    // B's farm name only counts as a secret when A's isn't the same (names can repeat).
    const secrets = [b.farmId, b.userName, sessionB, ...(b.farmName === a.farmName ? [] : [b.farmName])];
    for (const secret of secrets) expect(text).not.toContain(secret);
    expect(await rowsOf(b.farmId)).toEqual(before);
  });
});

describe("BE-12: no endpoint skips the isolation test", () => {
  it("every /api/v1/me route has a case", () => {
    const strip = (p: string) => p.replace(/\/$/, "");
    const routes = new Set(
      app.routes.filter((r) => r.method !== "ALL" && r.path.startsWith("/api/v1/me")).map((r) => `${r.method} ${strip(r.path)}`),
    );
    const covered = new Set(CASES.map((c) => `${c.method} ${c.path}`));
    expect([...routes].sort()).toEqual([...covered].sort());
  });
});

describe("BE-14: changes from other websites are refused", () => {
  const OWN = "http://localhost:5173"; // tests run with the local-development site list

  it.each([
    ["POST", "/api/v1/me/sleep"],
    ["POST", "/api/v1/me/gill/sales"],
    ["DELETE", "/api/v1/me"],
    ["PATCH", "/api/v1/me/character"],
    ["POST", "/api/v1/auth/login/options"],
  ])("%s %s from another site: 403 forbidden_origin, nothing changes", async (method, path) => {
    const a = await player("full");
    const before = await rowsOf(a.farmId);
    const res = await app.request(
      path,
      { method, headers: { cookie: a.cookie, Origin: "https://evil.example", "content-type": "application/json" }, body: "{}" },
      env,
    );
    expect(res.status).toBe(403);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(await res.json()).toEqual({ error: { code: "forbidden_origin", message: "Requests must come from Peachy Acres." } });
    expect(await rowsOf(a.farmId)).toEqual(before);
  });

  it("the game's own Origin and no Origin are allowed; reads are never refused", async () => {
    const a = await player("full");
    const own = await app.request("/api/v1/me/sleep", { method: "POST", headers: { cookie: a.cookie, Origin: OWN } }, env);
    expect(own.status).toBe(200);
    expect((await call(app, "POST", "/api/v1/me/sleep", a.cookie)).status).toBe(200);
    const read = await app.request("/api/v1/me/inventory", { headers: { cookie: a.cookie, Origin: "https://evil.example" } }, env);
    expect(read.status).toBe(200);
  });

  it("the live site's own address is the only one allowed there", () => {
    expect(isOwnOrigin("https://peachyacres.2cgyzybd7r.workers.dev", undefined)).toBe(true);
    expect(isOwnOrigin("http://localhost:5173", undefined)).toBe(false);
    expect(isOwnOrigin("https://peachyacres.2cgyzybd7r.workers.dev.evil.example", undefined)).toBe(false);
    expect(isOwnOrigin("http://localhost:5173", "true")).toBe(true);
  });
});
