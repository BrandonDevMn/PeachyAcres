// The 21 character icons, docs/specs/003-character-creation.md. Shared with the frontend, which
// shows /characters/<id>.png for each. Reading order of the art sheet; the mermaid, elf archer
// and princess are left out on purpose.

export const ICON_IDS = [
  "robot", "farmer", "knight", "witch", "wizard", "vampire", "ghost", "fairy", "archer", "pirate",
  "viking", "soldier", "plague-doctor", "mushroom", "fox", "dryad", "frog", "beekeeper", "cactus",
  "rogue", "lilac",
] as const;

export type IconId = (typeof ICON_IDS)[number];
