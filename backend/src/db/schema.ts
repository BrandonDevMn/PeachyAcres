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
