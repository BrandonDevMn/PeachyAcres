import { getTableConfig } from "drizzle-orm/sqlite-core";
import { describe, expect, it } from "vitest";
import { characters, farmProfiles, farms, inventory, passkeys, sessions } from "../../src/db/schema";

// The Drizzle schema must match the migrations.

describe("schema: inventory (docs/design/items.md)", () => {
  it("keys inventory by farm and item", () => {
    expect(getTableConfig(inventory).name).toBe("inventory");
    const [pk] = getTableConfig(inventory).primaryKeys;
    expect(pk!.columns.map((c) => c.name)).toEqual(["farm_id", "item_id"]);
  });
});

// Specs 002 to 004 and 008: these all belong to a farm.
describe("schema: farms", () => {
  it.each([
    ["passkeys", passkeys],
    ["sessions", sessions],
    ["characters", characters],
    ["farm_profiles", farmProfiles],
    ["inventory", inventory],
  ] as const)("points %s.farm_id at farms.id", (_name, table) => {
    const [fk] = getTableConfig(table).foreignKeys;
    const ref = fk!.reference();
    expect(ref.columns.map((c) => c.name)).toEqual(["farm_id"]);
    expect(ref.foreignTable).toBe(farms);
    expect(ref.foreignColumns.map((c) => c.name)).toEqual(["id"]);
  });

  it("keeps user names unique ignoring case (docs/design/player.md)", () => {
    const idx = getTableConfig(characters).indexes.find((i) => i.config.name === "characters_user_name_key");
    expect(idx?.config.unique).toBe(true);
    expect(idx?.config.columns.map((c) => (c as { name: string }).name)).toEqual(["user_name_key"]);
  });
});
