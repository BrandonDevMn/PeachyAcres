import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ALL_ICONS, farmIcon, iconSrc, itemIcon, menuIcon } from "../src/icons";

// Covers docs/ux/design-system.md (now: the old folders are gone). AC-2 and AC-6 are checked by every
// screen's tests, which now expect /icons/<id>.png. AC-4 (hand-made art wins) is in the script.

const publicDir = path.resolve(import.meta.dirname, "../public");
const iconsDir = path.join(publicDir, "icons");

/** Width, height, colour type and palette size from a PNG's chunks. */
function pngInfo(file: string) {
  const buf = readFileSync(file);
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  const colourType = buf[25]!;
  let paletteColours = 0;
  for (let i = 8; i < buf.length; ) {
    const len = buf.readUInt32BE(i);
    const type = buf.subarray(i + 4, i + 8).toString("ascii");
    if (type === "PLTE") paletteColours = len / 3;
    i += 12 + len;
  }
  return { width, height, colourType, paletteColours };
}

describe("DS-4: one folder, one list", () => {
  it("has exactly one icon file per listed icon", () => {
    expect(ALL_ICONS).toHaveLength(492); // + 3 woods, planks, Clover, Walnut and Owl Feather, - 3 Fortune runes (docs/design/gathering.md, crafting.md) // + Garden Snakes (docs/design/garden-snakes.md) // - Wooden Armor (docs/design/skills.md, SKILL-20) // + Mexican Train (docs/design/mexican-train.md) // + Peachy Cart and Peachy Dash (docs/design/peachy-cart.md, peachy-dash.md) // + the mini games' 3 (docs/design/mini-games.md) // + Golf and Rooms (docs/design/golf.md, rooms.md) // + Taylor and Seams Right (docs/design/town.md); // - 21 profile pictures (docs/ux/avatar.md, AVATAR-29) // + the Math button (docs/ux/math.md); // + 18 more runes; + 8 runes (docs/design/magic.md, MAGIC-4) // + Brewce, his shop, the Alchemy and Magic Table tiles, 3 alchemy stands and 5 items (docs/design/alchemy.md, magic.md); // + the library's 7 tiles and its icon (docs/ux/library.md); + 89 fish (docs/design/fishing.md, FISH-6); + the Bonfire (docs/ux/bonfire.md); + the cut Diamond (docs/design/crafting.md, CRAFT-7); + the Aquarium and Glass (docs/ux/aquarium.md); + 8 mine bosses, 4 poses each, and their 8 items (docs/design/mine-bosses.md); + 10 armors (docs/design/combat.md, COMBAT-16); + Delving (docs/ux/delving.md); + 30 tools, 5 ores, 5 ingots and Sand (docs/design/skills.md, SKILL-10); + the Updater (docs/ux/misc.md); + Todos; + the creamery (tile, 3 states), thistle (seeds, crop, 2 field pictures), Honey, Mayonnaise, Cheese and Yogurt; // + coffee (seeds, beans, 2 field pictures, the cup) and Cooked Fish; // + the kitchen, smelters, ingots and Scrambled Eggs; // + 8 raw ores and uncut gems (docs/design/gathering.md, GATHER-11); // + the workbench, - Timber and his shop (docs/design/town.md); // + Hay There's icon, bale and 3 hens (docs/design/hay-there.md); // + Solitaire (docs/design/casino.md); // + Dice and Life Counter (docs/ux/misc.md); // + Share, Switch farmer, Calendar and Kennels, 2 dog troughs (docs/design/account.md, dogs.md); // + Relationships and 2 hearts (docs/design/news-board.md); // + 11 storefronts (docs/ux/app-shell.md, SHELL-14); // + Buddy and Paige (docs/design/guilds.md, library.md); // + 24 better tools (docs/design/skills.md, SKILL-10); // + the admin icon (docs/design/admin.md); // + 2 Cavaliers, 3 dog beds and 2 Dogs icons (docs/design/dogs.md); // + 6 skills (docs/design/skills.md); + Lola, the casino, slots and blackjack (docs/design/casino.md); // 72 + 7 farming items, 8 field pictures, Petunia (specs 029, 030) + 16 foraging (specs 037, 038) + 4 Marnie and keepsakes (docs/design/town.md) + 12 enemy frames (docs/design/combat.md) + the Sword (docs/design/town.md) + the News Board and blessing (docs/design/time.md) + Bonnie, the center, the mailbox, the letter and 3 medals (docs/design/community.md) + Walter, the barn, stall and trough (docs/design/animals.md) + Daisy, the cow, the full trough, pail, feed and milk (docs/design/animals.md) + the coop, chicken, egg, nest and coop troughs (docs/design/animals.md)
    expect(readdirSync(iconsDir).sort()).toEqual(ALL_ICONS.map((id) => `${id}.png`).sort());
  });

  it.each(ALL_ICONS)("%s is 48 x 48, a palette PNG with at most 33 entries, under 10 KB", (id) => {
    const file = path.join(iconsDir, `${id}.png`);
    const info = pngInfo(file);
    expect([info.width, info.height]).toEqual([48, 48]);
    expect(info.colourType).toBe(3); // palette
    expect(info.paletteColours).toBeLessThanOrEqual(33); // 32 colours + transparent
    expect(statSync(file).size).toBeLessThan(10 * 1024);
  });

  it("builds paths from ids", () => {
    expect(iconSrc("menu-crossroads")).toBe("/icons/menu-crossroads.png");
    expect(menuIcon("your-page")).toBe("/icons/menu-your-page.png");
    expect(itemIcon("gold")).toBe("/icons/item-gold.png");
    expect(farmIcon("cottage")).toBe("/icons/farm-cottage.png");
    expect(itemIcon("raincoat")).toBe("/avatar/top/raincoat-icon.webp");
  });
});

describe("DS-4: crisp scaling", () => {
  it("draws every /icons/ image with image-rendering: pixelated", () => {
    const css = readFileSync(path.resolve(import.meta.dirname, "../src/index.css"), "utf8");
    expect(css).toMatch(/img\[src\^="\/icons\/"\]\s*\{[^}]*image-rendering:\s*pixelated/);
  });
});

describe("the old image folders are gone", () => {
  it.each(["characters", "farms", "items", "menus"])("public/%s is gone", (dir) => {
    expect(existsSync(path.join(publicDir, dir))).toBe(false);
  });
});
