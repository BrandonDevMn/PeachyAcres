import { getTableConfig } from "drizzle-orm/sqlite-core";
import { describe, expect, it } from "vitest";
import { inventory, players, plots } from "../../src/db/schema";

// The Drizzle schema must match docs/specs/001-farming.md and migrations/0001_init.sql.

describe("schema", () => {
  it("names the tables as the migration does", () => {
    expect(getTableConfig(players).name).toBe("players");
    expect(getTableConfig(plots).name).toBe("plots");
    expect(getTableConfig(inventory).name).toBe("inventory");
  });

  it("points plots.player_id at players.id", () => {
    const [fk] = getTableConfig(plots).foreignKeys;
    const ref = fk!.reference();
    expect(ref.columns.map((c) => c.name)).toEqual(["player_id"]);
    expect(ref.foreignTable).toBe(players);
    expect(ref.foreignColumns.map((c) => c.name)).toEqual(["id"]);
  });

  it("points inventory.player_id at players.id", () => {
    const [fk] = getTableConfig(inventory).foreignKeys;
    const ref = fk!.reference();
    expect(ref.columns.map((c) => c.name)).toEqual(["player_id"]);
    expect(ref.foreignTable).toBe(players);
    expect(ref.foreignColumns.map((c) => c.name)).toEqual(["id"]);
  });

  it("allows only one plot per player slot", () => {
    const idx = getTableConfig(plots).indexes.find((i) => i.config.name === "plots_player_slot");
    expect(idx?.config.unique).toBe(true);
    expect(idx?.config.columns.map((c) => (c as { name: string }).name)).toEqual(["player_id", "slot"]);
  });

  it("keys inventory by player and item", () => {
    const [pk] = getTableConfig(inventory).primaryKeys;
    expect(pk!.columns.map((c) => c.name)).toEqual(["player_id", "item_id"]);
  });
});
