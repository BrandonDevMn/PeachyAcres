// Items, docs/specs/008-inventory.md. Shared with the frontend, which shows /items/<id>.png and the
// name. List order is the order the inventory shows them in.

export const ITEMS = [
  { id: "gold", name: "Gold" },
  { id: "fishing-pole", name: "Fishing pole" },
] as const;

export type ItemId = (typeof ITEMS)[number]["id"];

export interface InventoryItem {
  itemId: ItemId;
  quantity: number;
}
