import { type Avatar, DEFAULT_AVATAR, wholeAvatar } from "@shared/avatar";
import type { PersonIcon } from "./icons";

// The townspeople as avatars, docs/ux/avatar.md (AVATAR-24): the same pieces and colors as the players', after their portraits, so anyone can
// dress exactly like one. The user's pictures; the colors are Claude's match to the portraits, approved by the user (2026-12-25).

const look = (more: Partial<Avatar>): Avatar => wholeAvatar({ ...DEFAULT_AVATAR, showArmor: false, ...more });

export const TOWN_LOOKS: Record<PersonIcon, Avatar> = {
  gill: look({ skin: "honey", hair: "white", eyes: "blue", haircut: "short", beard: "fisherman", beardColor: "white", headwear: "rain-hat", top: "raincoat", bottoms: "riding-trousers", shoes: "rubber-boots", dyes: { "riding-trousers": "navy" } }),
  rocky: look({ skin: "porcelain", hair: "silver", eyes: "gray", haircut: "wild", glasses: "round-glasses", top: "tweed-waistcoat", bottoms: "jeans", shoes: "lace-ups", dyes: { jeans: "tan" } }),
  petunia: look({ skin: "peach", hair: "ginger", eyes: "green", haircut: "braids", headwear: "straw-hat", top: "garden-apron", bottoms: "pleated-skirt", shoes: "clogs", dyes: { "pleated-skirt": "tan" } }),
  walter: look({ skin: "tan", hair: "copper", eyes: "brown", haircut: "tousled", beard: "full", beardColor: "copper", headwear: "aviator-cap", top: "work-vest", bottoms: "patched-trousers", shoes: "boots", dyes: { boots: "dark-brown" } }),
  marnie: look({ skin: "peach", hair: "crimson", eyes: "green", haircut: "ponytail", headwear: "goggles", scarf: "scarf", top: "explorers-vest", bottoms: "cargo-trousers", shoes: "buckled-boots" }),
  brewce: look({ skin: "tan", hair: "graying", eyes: "brown", haircut: "shaggy", beard: "scruffy", beardColor: "graying", headwear: "wizard-hat", top: "wizards-coat", bottoms: "jeans", shoes: "curly-shoes", dyes: { jeans: "chestnut" } }),
  daisy: look({ skin: "peach", hair: "auburn", eyes: "brown", haircut: "wavy", headwear: "straw-hat", scarf: "scarf", top: "farm-vest", bottoms: "riding-trousers", shoes: "riding-boots", dyes: { scarf: "rose" } }),
  lola: look({ skin: "caramel", hair: "auburn", eyes: "brown", haircut: "curls", top: "dealers-waistcoat", bottoms: "slim-trousers", shoes: "clogs", dyes: { clogs: "black" } }),
  bonnie: look({ skin: "porcelain", hair: "ash-brown", eyes: "brown", haircut: "updo", glasses: "round-glasses", top: "embroidered-vest", bottoms: "long-skirt", shoes: "buckled-shoes" }),
  paige: look({ skin: "caramel", hair: "dark-brown", eyes: "brown", haircut: "bun", glasses: "round-glasses", top: "cardigan", bottoms: "pleated-skirt", shoes: "boots", dyes: { boots: "dark-brown" } }),
  buddy: look({ skin: "brown", hair: "silver", eyes: "brown", haircut: "short-curls", beard: "trimmed", beardColor: "silver", headwear: "captains-cap", top: "captains-waistcoat", bottoms: "smart-trousers", shoes: "clogs", dyes: { clogs: "black" } }),
  taylor: look({ skin: "tan", hair: "silver", eyes: "violet", haircut: "swept-back", glasses: "honeycomb-frames", top: "button-up-bloom-jacket", bottoms: "jeans", shoes: "berry-step-loafers", dyes: { jeans: "mustard" } }),
};
