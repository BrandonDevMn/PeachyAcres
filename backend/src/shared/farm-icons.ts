// The 4 farm icons, docs/specs/004-farm-setup.md. Looks only. Shared with the frontend, which
// shows /farms/<id>.png with the label under it. Reading order of the art sheet.

export const FARM_ICONS = [
  { id: "cottage", label: "Cottage" },
  { id: "tech-dome", label: "Tech dome" },
  { id: "swamp-hut", label: "Swamp hut" },
  { id: "desert-oasis", label: "Desert oasis" },
] as const;

export type FarmIconId = (typeof FARM_ICONS)[number]["id"];
