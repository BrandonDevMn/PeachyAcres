import { sql } from "drizzle-orm";
import { index, integer, primaryKey, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

// Timestamps are milliseconds since the Unix epoch.

// Passkey sign-in, docs/tech/backend.md (BE-19 to BE-23) and migrations/0002_passkey_auth.sql.
// No personal data: random ids, public keys, counters, hashes and times only.

export const farms = sqliteTable("farms", {
  id: text("id").primaryKey(),
  createdAt: integer("created_at").notNull(),
  // docs/design/account.md, migrations/0025_farmers.sql: null is an account of one.
  accountId: text("account_id"),
  lastPlayedAt: integer("last_played_at"),
});

export const passkeys = sqliteTable("passkeys", {
  credentialId: text("credential_id").primaryKey(),
  farmId: text("farm_id")
    .notNull()
    .references(() => farms.id),
  publicKey: text("public_key").notNull(),
  signCount: integer("sign_count").notNull(),
  createdAt: integer("created_at").notNull(),
});

export const sessions = sqliteTable("sessions", {
  tokenHash: text("token_hash").primaryKey(),
  farmId: text("farm_id")
    .notNull()
    .references(() => farms.id),
  createdAt: integer("created_at").notNull(),
  expiresAt: integer("expires_at").notNull(),
});

export const authChallenges = sqliteTable("auth_challenges", {
  challenge: text("challenge").primaryKey(),
  kind: text("kind", { enum: ["register", "login"] }).notNull(),
  farmId: text("farm_id"),
  expiresAt: integer("expires_at").notNull(),
});

// Characters, docs/design/player.md and migrations/0003_characters.sql.
export const characters = sqliteTable(
  "characters",
  {
    farmId: text("farm_id")
      .primaryKey()
      .references(() => farms.id),
    userName: text("user_name").notNull(),
    userNameKey: text("user_name_key").notNull(),
    iconId: text("icon_id").notNull(),
    createdAt: integer("created_at").notNull(),
    // Energy and health, docs/design/player.md and migrations/0006_player_stats.sql.
    energy: integer("energy").notNull().default(10),
    energyMax: integer("energy_max").notNull().default(10),
    /** PLAYER-17: 1 once energy is in the numbers of change 173; new characters start with it. */
    energyX10: integer("energy_x10").notNull().default(0),
    health: integer("health").notNull().default(10),
    healthMax: integer("health_max").notNull().default(10),
    // Days since the player started, docs/design/time.md and migrations/0007_calendar.sql.
    dayCount: integer("day_count").notNull().default(0),
    // Plots owned, docs/design/farming.md and migrations/0011_plots.sql.
    plots: integer("plots").notNull().default(1),
    plotsMark: text("plots_mark"),
    // Barns built, docs/design/animals.md and migrations/0013_barns.sql.
    barns: integer("barns").notNull().default(0),
    barnsMark: text("barns_mark"),
    // Coops built, docs/design/animals.md and migrations/0016_coops.sql.
    coops: integer("coops").notNull().default(0),
    coopsMark: text("coops_mark"),
    /** docs/design/kitchen.md: the last meal's mark. */
    mealMark: text("meal_mark"),
    // docs/design/player.md: the character level; energy_max and health_max already include its bonus.
    level: integer("level").notNull().default(1),
    // docs/design/casino.md: the casino batch's mark, so a play's Peachies move only with its own energy.
    casinoMark: text("casino_mark"),
    // docs/design/dogs.md: kennels built, and the build batch's mark.
    dogBeds: integer("dog_beds").notNull().default(0),
    dogBedsMark: text("dog_beds_mark"),
    // docs/ux/avatar.md: the avatar's outfit as JSON; empty until the player saves one. The three colors are where it was kept before
    // (migrations/0045_avatar.sql), still written so a rollback finds them.
    avatarLook: text("avatar_look"),
    avatarSkin: text("avatar_skin"),
    avatarHair: text("avatar_hair"),
    avatarEyes: text("avatar_eyes"),
    /** AVATAR-27: 1 once they have their starter clothes; new characters start with it. */
    clothed: integer("clothed").notNull().default(0),
  },
  (t) => [uniqueIndex("characters_user_name_key").on(t.userNameKey)],
);

// Farm setup, docs/design/player.md and migrations/0004_farm_profiles.sql.
export const farmProfiles = sqliteTable("farm_profiles", {
  farmId: text("farm_id")
    .primaryKey()
    .references(() => farms.id),
  name: text("name").notNull(),
  iconId: text("icon_id").notNull(),
  createdAt: integer("created_at").notNull(),
  // docs/design/player.md: the name in lower case, unique (migrations/0012_farm_name_key.sql).
  nameKey: text("name_key"),
});

// The field, docs/design/farming.md and migrations/0008_field.sql.
export const fieldSlots = sqliteTable(
  "field_slots",
  {
    farmId: text("farm_id")
      .notNull()
      .references(() => farms.id),
    slot: integer("slot").notNull(),
    crop: text("crop").notNull(),
    plantedDay: integer("planted_day").notNull(),
    wateredDays: integer("watered_days").notNull().default(0),
    lastWateredDay: integer("last_watered_day"),
    plantMark: text("plant_mark"),
    waterMark: text("water_mark"),
    /** FARM-8: the day it last gave a fruit. */
    fruitDay: integer("fruit_day"),
  },
  (t) => [primaryKey({ columns: [t.farmId, t.slot] })],
);

// Plots 2 and up, docs/design/farming.md and migrations/0011_plots.sql: the same columns, slots
// numbered across plots (plot 2 holds 11 to 20). Plot 1 stays in field_slots.
export const plotSlots = sqliteTable(
  "plot_slots",
  {
    farmId: text("farm_id")
      .notNull()
      .references(() => farms.id),
    slot: integer("slot").notNull(),
    crop: text("crop").notNull(),
    plantedDay: integer("planted_day").notNull(),
    wateredDays: integer("watered_days").notNull().default(0),
    lastWateredDay: integer("last_watered_day"),
    plantMark: text("plant_mark"),
    waterMark: text("water_mark"),
    /** FARM-8: the day it last gave a fruit. */
    fruitDay: integer("fruit_day"),
  },
  (t) => [primaryKey({ columns: [t.farmId, t.slot] })],
);

// Inventory, docs/design/items.md and migrations/0005_inventory.sql.
export const inventory = sqliteTable(
  "inventory",
  {
    farmId: text("farm_id")
      .notNull()
      .references(() => farms.id),
    itemId: text("item_id").notNull(),
    quantity: integer("quantity").notNull(),
  },
  (t) => [primaryKey({ columns: [t.farmId, t.itemId] })],
);

// Battles, docs/design/combat.md and migrations/0009_battles.sql. The "one active battle per
// farm" index is partial, so it lives in the migration only.
export const battles = sqliteTable("battles", {
  id: text("id").primaryKey(),
  farmId: text("farm_id")
    .notNull()
    .references(() => farms.id),
  enemy: text("enemy").notNull(),
  placeId: text("place_id").notNull(),
  level: integer("level"), // docs/design/delving.md, migrations/0032_delving.sql
  enemyHp: integer("enemy_hp").notNull(),
  enemyHpMax: integer("enemy_hp_max").notNull(),
  turn: integer("turn").notNull().default(0),
  status: text("status").notNull().default("active"),
  lastRequestId: text("last_request_id"),
  lastAnswer: text("last_answer"),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
});

// Delving, docs/design/delving.md and migrations/0032_delving.sql.
export const delves = sqliteTable("delves", {
  farmId: text("farm_id")
    .primaryKey()
    .references(() => farms.id),
  cleared: integer("cleared").notNull().default(0),
});

// The mine's bosses, docs/design/mine-bosses.md and migrations/0033_mine_bosses.sql.
export const mineBosses = sqliteTable("mine_bosses", {
  farmId: text("farm_id")
    .primaryKey()
    .references(() => farms.id),
  cleared: integer("cleared").notNull().default(0),
});

// Community Center and Mailbox, docs/design/community.md and migrations/0010.
export const communityWeeks = sqliteTable("community_weeks", {
  weekStart: integer("week_start").primaryKey(),
  loop: integer("loop").notNull(),
  step: integer("step").notNull(),
  itemId: text("item_id").notNull(),
  goal: integer("goal").notNull(),
  afterMiss: integer("after_miss").notNull().default(0),
  settled: integer("settled").notNull().default(0),
});

export const communityGifts = sqliteTable("community_gifts", {
  id: text("id").primaryKey(),
  weekStart: integer("week_start").notNull(),
  farmId: text("farm_id")
    .notNull()
    .references(() => farms.id),
  quantity: integer("quantity").notNull(),
  createdAt: integer("created_at").notNull(),
});

export const mail = sqliteTable(
  "mail",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id")
      .notNull()
      .references(() => farms.id),
    weekStart: integer("week_start").notNull(),
    place: integer("place").notNull(),
    itemId: text("item_id").notNull(),
    quantity: integer("quantity").notNull(),
    createdAt: integer("created_at").notNull(),
  },
  (t) => [uniqueIndex("mail_one_per_week").on(t.farmId, t.weekStart)],
);

// Livestock, docs/design/animals.md and migrations/0014_livestock.sql.
export const cows = sqliteTable(
  "cows",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id")
      .notNull()
      .references(() => farms.id),
    barn: integer("barn").notNull(),
    stall: integer("stall").notNull(),
    name: text("name").notNull(),
    fedDay: integer("fed_day"),
    milkedDay: integer("milked_day"),
    milkMark: text("milk_mark"),
    createdAt: integer("created_at").notNull(),
  },
  (t) => [uniqueIndex("cows_one_per_stall").on(t.farmId, t.barn, t.stall)],
);

export const troughs = sqliteTable(
  "troughs",
  {
    farmId: text("farm_id")
      .notNull()
      .references(() => farms.id),
    barn: integer("barn").notNull(),
    full: integer("full").notNull().default(0),
    fillMark: text("fill_mark"),
  },
  (t) => [primaryKey({ columns: [t.farmId, t.barn] })],
);

// Admin panel, docs/design/admin.md and migrations/0015_admin.sql.
export const admins = sqliteTable("admins", {
  farmId: text("farm_id")
    .primaryKey()
    .references(() => farms.id),
  createdAt: integer("created_at").notNull(),
});

export const adminLog = sqliteTable("admin_log", {
  id: text("id").primaryKey(),
  adminFarmId: text("admin_farm_id").notNull(),
  adminName: text("admin_name").notNull(),
  playerFarmId: text("player_farm_id").notNull(),
  playerName: text("player_name").notNull(),
  itemId: text("item_id").notNull(),
  change: integer("change").notNull(),
  createdAt: integer("created_at").notNull(),
});

// Chicken coops, docs/design/animals.md and migrations/0016_coops.sql.
export const chickens = sqliteTable(
  "chickens",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id")
      .notNull()
      .references(() => farms.id),
    coop: integer("coop").notNull(),
    nest: integer("nest").notNull(),
    name: text("name").notNull(),
    fedDay: integer("fed_day"),
    gatheredDay: integer("gathered_day"),
    gatherMark: text("gather_mark"),
    createdAt: integer("created_at").notNull(),
  },
  (t) => [uniqueIndex("chickens_one_per_nest").on(t.farmId, t.coop, t.nest)],
);

export const coopTroughs = sqliteTable(
  "coop_troughs",
  {
    farmId: text("farm_id")
      .notNull()
      .references(() => farms.id),
    coop: integer("coop").notNull(),
    full: integer("full").notNull().default(0),
    fillMark: text("fill_mark"),
  },
  (t) => [primaryKey({ columns: [t.farmId, t.coop] })],
);

// Skills, docs/design/skills.md and migrations/0017_skills.sql. Total XP per skill; the level
// is worked out from it (game/skills.ts). A missing row is level 1 with 0 XP.
export const skills = sqliteTable(
  "skills",
  {
    farmId: text("farm_id")
      .notNull()
      .references(() => farms.id),
    skill: text("skill").notNull(),
    /** SKILL-19: from before XP grew: counts ten times. */
    xp: integer("xp").notNull().default(0),
    /** Everything since. */
    gained: integer("gained").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.farmId, t.skill] })],
);

// Lola Stakes's casino, docs/design/casino.md and migrations/0019_blackjack.sql. Cards are
// JSON; at most one active hand per farm (a partial unique index in the migration).
export const blackjackHands = sqliteTable("blackjack_hands", {
  id: text("id").primaryKey(),
  farmId: text("farm_id")
    .notNull()
    .references(() => farms.id),
  deck: text("deck").notNull(),
  player: text("player").notNull(),
  dealer: text("dealer").notNull(),
  status: text("status").notNull(),
  turn: integer("turn").notNull().default(0),
  mark: text("mark"),
  createdAt: integer("created_at").notNull(),
});

// Solitaire, docs/design/casino.md and migrations/0027_solitaire.sql: the farm's game that's been paid
// for and not won yet.
export const solitaireGames = sqliteTable("solitaire_games", {
  farmId: text("farm_id")
    .primaryKey()
    .references(() => farms.id),
  id: text("id").notNull(),
  createdAt: integer("created_at").notNull(),
});

// Hay There, docs/design/hay-there.md and migrations/0028_hay_runs.sql: the farm's run that hasn't been
// paid out.
export const hayRuns = sqliteTable("hay_runs", {
  farmId: text("farm_id")
    .primaryKey()
    .references(() => farms.id),
  id: text("id").notNull(),
  startedAt: integer("started_at").notNull(),
});

// Mini games, docs/design/mini-games.md and migrations/0048_mini_rounds.sql: the farm's round that hasn't been
// finished. `finds` is JSON. Nothing uses it any more (docs/tech/backend.md, Gotchas): drop it in a later release.
export const miniRounds = sqliteTable("mini_rounds", {
  farmId: text("farm_id")
    .primaryKey()
    .references(() => farms.id),
  id: text("id").notNull(),
  skill: text("skill").notNull(),
  stage: integer("stage").notNull(),
  finds: text("finds").notNull(),
  startedAt: integer("started_at").notNull(),
});

// Cavaliers, docs/design/dogs.md and migrations/0020_dogs.sql. `bed` is the dog's spot, four to a
// kennel (kennelOf in game/dogs.ts), one dog each (a unique index in the migration).
export const dogs = sqliteTable("dogs", {
  id: text("id").primaryKey(),
  farmId: text("farm_id")
    .notNull()
    .references(() => farms.id),
  bed: integer("bed").notNull(),
  name: text("name").notNull(),
  coat: text("coat").notNull(),
  adventureDay: integer("adventure_day"),
  adventureMark: text("adventure_mark"),
  // DOG-9, migrations/0023_dog_troughs.sql: the day it was last fed for; its kennel's
  // trough is full when any dog in the kennel has trough_full.
  fedDay: integer("fed_day"),
  troughFull: integer("trough_full").notNull().default(0),
  troughMark: text("trough_mark"),
  createdAt: integer("created_at").notNull(),
});

// Guilds, docs/design/guilds.md and migrations/0021_guilds.sql. A member's own id is what other
// members see, never a farm id. One membership per farm and guild (a unique index in the migration).
export const guilds = sqliteTable("guilds", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  code: text("code").notNull(),
  masterFarmId: text("master_farm_id")
    .notNull()
    .references(() => farms.id),
  createdAt: integer("created_at").notNull(),
});

export const guildMembers = sqliteTable("guild_members", {
  id: text("id").primaryKey(),
  guildId: text("guild_id")
    .notNull()
    .references(() => guilds.id),
  farmId: text("farm_id")
    .notNull()
    .references(() => farms.id),
  joinedAt: integer("joined_at").notNull(),
});

export const guildChest = sqliteTable(
  "guild_chest",
  {
    guildId: text("guild_id")
      .notNull()
      .references(() => guilds.id),
    itemId: text("item_id").notNull(),
    quantity: integer("quantity").notNull(),
  },
  (t) => [primaryKey({ columns: [t.guildId, t.itemId] })],
);

// Gifts between guildmates, docs/design/guilds.md (GUILD-10) and migrations/0044_gifts.sql: waiting in a Mailbox until taken. Used tools
// have a row each in gift_tools, as in a chest.
export const gifts = sqliteTable(
  "gifts",
  {
    id: text("id").primaryKey(),
    /** Whose Mailbox it's in. */
    farmId: text("farm_id")
      .notNull()
      .references(() => farms.id),
    fromName: text("from_name").notNull(),
    itemId: text("item_id").notNull(),
    quantity: integer("quantity").notNull(),
    createdAt: integer("created_at").notNull(),
  },
  (t) => [index("gifts_farm").on(t.farmId)],
);

// News Board jobs and hearts, docs/design/news-board.md and migrations/0022_jobs.sql.
export const jobBoards = sqliteTable("job_boards", {
  farmId: text("farm_id")
    .primaryKey()
    .references(() => farms.id),
  filledDay: integer("filled_day").notNull(),
  posted: integer("posted").notNull().default(0),
  fillMark: text("fill_mark"),
});

export const jobs = sqliteTable("jobs", {
  id: text("id").primaryKey(),
  farmId: text("farm_id")
    .notNull()
    .references(() => farms.id),
  number: integer("number").notNull(),
  person: text("person").notNull(),
  itemId: text("item_id").notNull(),
  quantity: integer("quantity").notNull(),
  pay: integer("pay").notNull(),
  postedDay: integer("posted_day").notNull(),
  doneMark: text("done_mark"),
});

// Gathering stages, docs/design/stages.md and migrations/0024_stages.sql.
export const stages = sqliteTable(
  "stages",
  {
    farmId: text("farm_id")
      .notNull()
      .references(() => farms.id),
    skill: text("skill").notNull(),
    season: integer("season").notNull(),
    catches: integer("catches").notNull(),
  },
  (t) => [primaryKey({ columns: [t.farmId, t.skill] })],
);

export const townHearts = sqliteTable(
  "town_hearts",
  {
    farmId: text("farm_id")
      .notNull()
      .references(() => farms.id),
    person: text("person").notNull(),
    hearts: integer("hearts").notNull(),
  },
  (t) => [primaryKey({ columns: [t.farmId, t.person] })],
);

// Tool durability and picks, docs/design/skills.md and migrations/0026_tool_wear.sql.
export const tools = sqliteTable("tools", {
  id: text("id").primaryKey(),
  farmId: text("farm_id")
    .notNull()
    .references(() => farms.id),
  itemId: text("item_id").notNull(),
  usesLeft: integer("uses_left").notNull(),
  wearMark: text("wear_mark"),
  /** MAGIC-3: its enchantment. */
  rune: text("rune"),
});

export const toolPicks = sqliteTable(
  "tool_picks",
  {
    farmId: text("farm_id")
      .notNull()
      .references(() => farms.id),
    kind: text("kind").notNull(),
    itemId: text("item_id"),
    toolId: text("tool_id"),
  },
  (t) => [primaryKey({ columns: [t.farmId, t.kind] })],
);

// The workbench, docs/design/crafting.md and migrations/0029_workbenches.sql.
export const workbenches = sqliteTable("workbenches", {
  farmId: text("farm_id")
    .primaryKey()
    .references(() => farms.id),
  id: text("id").notNull(),
  builtAt: integer("built_at").notNull(),
  craftMark: text("craft_mark"),
});

// The kitchen, docs/design/kitchen.md, and smelters, docs/design/smelters.md (migrations/0030_kitchens_smelters.sql).
export const kitchens = sqliteTable("kitchens", {
  farmId: text("farm_id")
    .primaryKey()
    .references(() => farms.id),
  id: text("id").notNull(),
  builtAt: integer("built_at").notNull(),
  craftMark: text("craft_mark"),
});

export const smelters = sqliteTable(
  "smelters",
  {
    farmId: text("farm_id")
      .notNull()
      .references(() => farms.id),
    number: integer("number").notNull(),
    ore: text("ore"),
    loadedDay: integer("loaded_day"),
    mark: text("mark"),
  },
  (t) => [primaryKey({ columns: [t.farmId, t.number] })],
);

// Creameries, docs/design/creameries.md (migrations/0031_creameries.sql).
export const creameries = sqliteTable(
  "creameries",
  {
    farmId: text("farm_id")
      .notNull()
      .references(() => farms.id),
    number: integer("number").notNull(),
    making: text("making"),
    loadedDay: integer("loaded_day"),
    mark: text("mark"),
  },
  (t) => [primaryKey({ columns: [t.farmId, t.number] })],
);

// Alchemy stands and the magic table, docs/design/alchemy.md and magic.md (migrations/0041_wizard.sql).
export const alchemyStands = sqliteTable(
  "alchemy_stands",
  {
    farmId: text("farm_id")
      .notNull()
      .references(() => farms.id),
    number: integer("number").notNull(),
    making: text("making"),
    loadedDay: integer("loaded_day"),
    mark: text("mark"),
  },
  (t) => [primaryKey({ columns: [t.farmId, t.number] })],
);
export const magicTables = sqliteTable("magic_tables", {
  farmId: text("farm_id")
    .primaryKey()
    .references(() => farms.id),
  id: text("id").notNull(),
  builtAt: integer("built_at").notNull(),
  craftMark: text("craft_mark"),
});

// The aquarium, docs/design/aquarium.md (migrations/0034_aquariums.sql).
export const aquariums = sqliteTable(
  "aquariums",
  {
    farmId: text("farm_id")
      .notNull()
      .references(() => farms.id),
    number: integer("number").notNull(),
    id: text("id").notNull(),
    builtAt: integer("built_at").notNull(),
    mark: text("mark"),
  },
  (t) => [primaryKey({ columns: [t.farmId, t.number] })],
);

export const aquariumFish = sqliteTable(
  "aquarium_fish",
  {
    id: text("id").primaryKey(),
    farmId: text("farm_id")
      .notNull()
      .references(() => farms.id),
    tank: integer("tank").notNull(),
    itemId: text("item_id").notNull(),
    addedAt: integer("added_at").notNull(),
  },
  (t) => [index("aquarium_fish_farm").on(t.farmId, t.tank)],
);

// The bonfire, docs/design/bonfire.md (migrations/0036_bonfires.sql).
export const bonfires = sqliteTable("bonfires", {
  farmId: text("farm_id")
    .primaryKey()
    .references(() => farms.id),
  id: text("id").notNull(),
  builtAt: integer("built_at").notNull(),
});

// How many of each fish a farm has caught, docs/design/fishing.md FISH-8 (migrations/0037_fish_catches.sql).
export const fishCatches = sqliteTable(
  "fish_catches",
  {
    farmId: text("farm_id")
      .notNull()
      .references(() => farms.id),
    itemId: text("item_id").notNull(),
    caught: integer("caught").notNull(),
  },
  (t) => [primaryKey({ columns: [t.farmId, t.itemId] })],
);

// The last solitaire game each farm was paid for, docs/ux/solitaire.md SOLI-19 (migrations/0038_solitaire_wins.sql).
export const solitaireWins = sqliteTable("solitaire_wins", {
  farmId: text("farm_id")
    .primaryKey()
    .references(() => farms.id),
  gameId: text("game_id").notNull(),
});

// Rooms, docs/design/rooms.md (migrations/0049_room_seats.sql).
export const roomSeats = sqliteTable(
  "room_seats",
  {
    farmId: text("farm_id")
      .primaryKey()
      .references(() => farms.id),
    id: text("id").notNull(),
    code: text("code").notNull(),
    host: integer("host").notNull(),
    build: text("build").notNull(),
    builtAt: text("built_at"),
    openUntil: integer("open_until"),
    expiresAt: integer("expires_at").notNull(),
    offer: text("offer"),
    answer: text("answer"),
    detailsAt: integer("details_at"),
  },
  (t) => [uniqueIndex("room_seats_host").on(t.code).where(sql`${t.host} = 1`), index("room_seats_code").on(t.code)],
);
