import { integer, primaryKey, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

// Mirrors docs/specs/001-farming.md. Timestamps are milliseconds since the Unix epoch.

export const players = sqliteTable("players", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  createdAt: integer("created_at").notNull(),
});

export const plots = sqliteTable(
  "plots",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    playerId: text("player_id")
      .notNull()
      .references(() => players.id),
    slot: integer("slot").notNull(),
    cropId: text("crop_id"),
    plantedAt: integer("planted_at"),
  },
  (t) => [uniqueIndex("plots_player_slot").on(t.playerId, t.slot)],
);

export const inventory = sqliteTable(
  "inventory",
  {
    playerId: text("player_id")
      .notNull()
      .references(() => players.id),
    itemId: text("item_id").notNull(),
    quantity: integer("quantity").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.playerId, t.itemId] })],
);

// Passkey sign-in, docs/specs/002-passkey-sign-in.md and migrations/0002_passkey_auth.sql.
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
});
