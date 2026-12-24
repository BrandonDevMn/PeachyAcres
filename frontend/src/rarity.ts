import { balance } from "@shared/balance";
import type { Rarity } from "@shared/fish";

// How rarities look and read, docs/ux/fishing.md (FISHUI-5). The colors are Claude's picks.

export const RARITY_NAME: Record<Rarity, string> = { common: "Common", uncommon: "Uncommon", rare: "Rare", epic: "Epic", legendary: "Legendary", mythic: "Mythic" };
export const RARITY_COLOR: Record<Rarity, string> = { common: "#8a8f98", uncommon: "#4f9a52", rare: "#3b7fd0", epic: "#8b52c4", legendary: "#d99a1c", mythic: "#cf3a2c" };

/** "a Trout", "an Aurora Ray". */
export const withA = (name: string) => `${/^[AEIOU]/.test(name) ? "an" : "a"} ${name}`;

/** FISH-3: "71.26%", "0.04%". */
export const oddsText = (rarity: Rarity) => `${balance.fishing.rarityOdds[rarity]}%`;

/** FISHUI-4: with Auto on, these stay up longer before the next cast. */
export const staysLonger = (rarity: Rarity) => rarity === "epic" || rarity === "legendary" || rarity === "mythic";
