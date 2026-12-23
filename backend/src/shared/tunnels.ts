import type { Month } from "./types";

// The seasonal mining tunnels, docs/design/gathering.md. Shared with the frontend for names and
// pictures. The mine gives `uncut`; `jewel` is the cut one, which nothing gives (GATHER-11).

export const TUNNELS = [
  {
    id: "sproutstone-tunnel",
    month: "sprong",
    name: "Sproutstone Tunnel",
    line: "Roots, vines and pink crystals",
    about: "An overgrown cavern filled with tangled roots, flowering vines, and sparkling pink crystals.",
    jewel: "bloomstone",
    uncut: "uncut-bloomstone",
  },
  {
    id: "sizzlepeak-tunnel",
    month: "soomer",
    name: "Sizzlepeak Tunnel",
    line: "Warm rocks and steaming cracks",
    about: "A suspiciously warm tunnel with glowing orange rocks, steaming cracks, and shimmering red jewels.",
    jewel: "sunburst-ruby",
    uncut: "uncut-sunburst-ruby",
  },
  {
    id: "crumblebrook-tunnel",
    month: "fumble",
    name: "Crumblebrook Tunnel",
    line: "Fallen leaves and giant mushrooms",
    about: "A rustic cavern covered in fallen leaves, golden minerals, and oversized mushrooms.",
    jewel: "amberleaf",
    uncut: "uncut-amberleaf",
  },
  {
    id: "shiverrock-tunnel",
    month: "winturr",
    name: "Shiverrock Tunnel",
    line: "Icicles and frozen pools",
    about: "A freezing cavern filled with icicles, frozen pools, and brilliant blue crystals.",
    jewel: "frost-sapphire",
    uncut: "uncut-frost-sapphire",
  },
] as const satisfies readonly { id: string; month: Month; name: string; line: string; about: string; jewel: string; uncut: string }[];

export type TunnelId = (typeof TUNNELS)[number]["id"] | "pebblepick-tunnel";

/** GATHER-1: the one that's open, all year, with the user's name and picture. The seasonal ones above are closed: they're here for their finds, and for old pages (GATHER-7). */
export const TUNNEL = { id: "pebblepick-tunnel", name: "Pebblepick Tunnel", picture: "mining" } as const;
export type Tunnel = typeof TUNNEL;
