import { type Avatar, DEFAULT_AVATAR } from "@shared/avatar";
import type { PersonIcon } from "./icons";

// The townspeople as avatars, docs/ux/avatar.md (AVATAR-24): the same pieces and colors as the players', after their portraits, so anyone can
// dress exactly like one. The user's pictures; the colors are Claude's match to the portraits, approved by the user (2026-12-25).

const look = (more: Partial<Avatar>): Avatar => ({ ...DEFAULT_AVATAR, showArmor: false, ...more });

export const TOWN_LOOKS: Record<PersonIcon, Avatar> = {
  gill: look({ skin: "honey", hair: "white", eyes: "blue", haircut: "short", beard: "fisherman", beardColor: "white", headwear: "rain-hat", top: "raincoat", topColor: "yellow", bottoms: "trousers", bottomsColor: "navy", shoes: "rubber-boots", shoesColor: "pine" }),
  rocky: look({ skin: "porcelain", hair: "silver", eyes: "gray", haircut: "wild", glasses: "round-glasses", top: "tweed-waistcoat", topColor: "chestnut", bottoms: "tweed-trousers", bottomsColor: "tan", shoes: "lace-ups", shoesColor: "dark-brown" }),
  petunia: look({ skin: "peach", hair: "ginger", eyes: "green", haircut: "braids", headwear: "flower-hat", top: "garden-apron", topColor: "green", bottoms: "garden-skirt", bottomsColor: "tan", shoes: "clogs", shoesColor: "leather" }),
  walter: look({ skin: "tan", hair: "copper", eyes: "brown", haircut: "tousled", beard: "full", beardColor: "copper", headwear: "aviator-cap", top: "work-vest", topColor: "leather", bottoms: "patched-trousers", bottomsColor: "gray", shoes: "work-boots", shoesColor: "dark-brown" }),
  marnie: look({ skin: "peach", hair: "crimson", eyes: "green", haircut: "ponytail", headwear: "goggles", scarf: "scarf", scarfColor: "purple", top: "explorers-vest", topColor: "leather", bottoms: "cargo-trousers", bottomsColor: "olive", shoes: "buckled-boots", shoesColor: "dark-brown" }),
  brewce: look({ skin: "tan", hair: "graying", eyes: "brown", haircut: "shaggy", beard: "scruffy", beardColor: "graying", headwear: "wizard-hat", top: "wizards-coat", topColor: "teal", bottoms: "wizards-trousers", bottomsColor: "chestnut", shoes: "curly-shoes", shoesColor: "leather" }),
  daisy: look({ skin: "peach", hair: "auburn", eyes: "brown", haircut: "wavy", headwear: "sun-hat", scarf: "scarf", scarfColor: "rose", top: "farm-vest", topColor: "leather", bottoms: "riding-trousers", bottomsColor: "cream", shoes: "riding-boots", shoesColor: "dark-brown" }),
  lola: look({ skin: "caramel", hair: "auburn", eyes: "brown", haircut: "curls", top: "dealers-waistcoat", topColor: "pine", bottoms: "slim-trousers", bottomsColor: "black", shoes: "heels", shoesColor: "black" }),
  bonnie: look({ skin: "porcelain", hair: "ash-brown", eyes: "brown", haircut: "updo", glasses: "round-glasses", top: "embroidered-vest", topColor: "olive", bottoms: "long-skirt", bottomsColor: "mustard", shoes: "buckled-shoes", shoesColor: "leather" }),
  paige: look({ skin: "caramel", hair: "dark-brown", eyes: "brown", haircut: "bun", glasses: "round-glasses", top: "cardigan", topColor: "teal", bottoms: "pleated-skirt", bottomsColor: "burgundy", shoes: "ankle-boots", shoesColor: "dark-brown" }),
  buddy: look({ skin: "brown", hair: "silver", eyes: "brown", haircut: "short-curls", beard: "trimmed", beardColor: "silver", headwear: "captains-cap", top: "captains-waistcoat", topColor: "navy", bottoms: "smart-trousers", bottomsColor: "cream", shoes: "polished-shoes", shoesColor: "black" }),
};
