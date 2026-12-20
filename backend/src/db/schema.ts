import { integer, primaryKey, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

// Timestamps are milliseconds since the Unix epoch.

// Passkey sign-in, docs/tech/backend.md (BE-19 to BE-23) and migrations/0002_passkey_auth.sql.
// No personal data: random ids, public keys, counters, hashes and times only.

export const farms = sqliteTable("farms", {
  id: text("id").primaryKey(),
  createdAt: integer("created_at").notNull(),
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

// Characters, docs/specs/003-character-creation.md and migrations/0003_characters.sql.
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
    // Energy and health, docs/specs/018-energy-health.md and migrations/0006_player_stats.sql.
    energy: integer("energy").notNull().default(10),
    energyMax: integer("energy_max").notNull().default(10),
    health: integer("health").notNull().default(10),
    healthMax: integer("health_max").notNull().default(10),
    // Days since the player started, docs/specs/019-calendar.md and migrations/0007_calendar.sql.
    dayCount: integer("day_count").notNull().default(0),
    // Plots owned, docs/specs/044-plots.md and migrations/0011_plots.sql.
    plots: integer("plots").notNull().default(1),
    plotsMark: text("plots_mark"),
    // Barns built, docs/specs/045-carpenter-and-barns.md and migrations/0013_barns.sql.
    barns: integer("barns").notNull().default(0),
    barnsMark: text("barns_mark"),
    // Coops built, docs/specs/050-chicken-coops.md and migrations/0016_coops.sql.
    coops: integer("coops").notNull().default(0),
    coopsMark: text("coops_mark"),
    // Spec 054: the character level; energy_max and health_max already include its bonus.
    level: integer("level").notNull().default(1),
    // Spec 055: the casino batch's mark, so a play's Gold moves only with its own energy.
    casinoMark: text("casino_mark"),
    // Spec 056: dog beds built, and the build batch's mark.
    dogBeds: integer("dog_beds").notNull().default(0),
    dogBedsMark: text("dog_beds_mark"),
  },
  (t) => [uniqueIndex("characters_user_name_key").on(t.userNameKey)],
);

// Farm setup, docs/specs/004-farm-setup.md and migrations/0004_farm_profiles.sql.
export const farmProfiles = sqliteTable("farm_profiles", {
  farmId: text("farm_id")
    .primaryKey()
    .references(() => farms.id),
  name: text("name").notNull(),
  iconId: text("icon_id").notNull(),
  createdAt: integer("created_at").notNull(),
  // Spec 047: the name in lower case, unique (migrations/0012_farm_name_key.sql).
  nameKey: text("name_key"),
});

// The field, docs/specs/029-farming.md and migrations/0008_field.sql.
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
  },
  (t) => [primaryKey({ columns: [t.farmId, t.slot] })],
);

// Plots 2 and up, docs/specs/044-plots.md and migrations/0011_plots.sql: the same columns, slots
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
  },
  (t) => [primaryKey({ columns: [t.farmId, t.slot] })],
);

// Inventory, docs/specs/008-inventory.md and migrations/0005_inventory.sql.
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

// Battles, docs/specs/039-battles.md and migrations/0009_battles.sql. The "one active battle per
// farm" index is partial, so it lives in the migration only.
export const battles = sqliteTable("battles", {
  id: text("id").primaryKey(),
  farmId: text("farm_id")
    .notNull()
    .references(() => farms.id),
  enemy: text("enemy").notNull(),
  placeId: text("place_id").notNull(),
  enemyHp: integer("enemy_hp").notNull(),
  enemyHpMax: integer("enemy_hp_max").notNull(),
  turn: integer("turn").notNull().default(0),
  status: text("status").notNull().default("active"),
  lastRequestId: text("last_request_id"),
  lastAnswer: text("last_answer"),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
});

// Community Center and Mailbox, docs/specs/043-community-center.md and migrations/0010.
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

// Livestock, docs/specs/048-livestock.md and migrations/0014_livestock.sql.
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

// Admin panel, docs/specs/051-admin-panel.md and migrations/0015_admin.sql.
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

// Chicken coops, docs/specs/050-chicken-coops.md and migrations/0016_coops.sql.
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

// Skills, docs/specs/053-skills.md and migrations/0017_skills.sql. Total XP per skill; the level
// is worked out from it (game/skills.ts). A missing row is level 1 with 0 XP.
export const skills = sqliteTable(
  "skills",
  {
    farmId: text("farm_id")
      .notNull()
      .references(() => farms.id),
    skill: text("skill").notNull(),
    xp: integer("xp").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.farmId, t.skill] })],
);

// Lola McLucky's casino, docs/specs/055-lola-casino.md and migrations/0019_blackjack.sql. Cards are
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

// Cavaliers, docs/specs/056-cavaliers.md and migrations/0020_dogs.sql. One dog per bed (a unique
// index in the migration).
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
  createdAt: integer("created_at").notNull(),
});
