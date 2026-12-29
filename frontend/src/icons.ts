import { balance } from "@shared/balance";
import { BOSSES, type BossId } from "@shared/bosses";
import { FARM_ICONS } from "@shared/farm-icons";
import { CLOTHES, clothesOf } from "@shared/avatar";
import { ITEMS, type BagItemId, itemPicture } from "@shared/items";
import { DUNGEON } from "@shared/delving";
import { POND, PONDS } from "@shared/ponds";
import { RESIDENTS, type Resident } from "@shared/townspeople";
import { TUNNEL, TUNNELS } from "@shared/tunnels";
import { WOODLAND, WOODLANDS } from "@shared/woodlands";
import type { Month } from "@shared/types";

// Every in-game icon, docs/ux/design-system.md DS-4. Each id is a 48 x 48 pixel-art PNG in
// /icons/<id>.png, built by frontend/scripts/make-pixel-icons.py. Screens ask for icons by id.

export const MENU_ICONS = [
  "crossroads",
  "peachyville",
  "your-page",
  "todos", // docs/ux/todos.md
  "inventory",
  "profile",
  "settings",
  // docs/design/gathering.md, and the seasonal ponds of docs/design/gathering.md.
  "fishing",
  "puddlewick-pond",
  "sizzlewater-pond",
  "tumbleleaf-pond",
  "shiverdeep-pond",
  // docs/design/time.md.
  "sleep",
  // docs/design/gathering.md.
  "mining",
  "sproutstone-tunnel",
  "sizzlepeak-tunnel",
  "crumblebrook-tunnel",
  "shiverrock-tunnel",
  // docs/design/gathering.md.
  "foraging",
  "blossomwood-grove",
  "sizzleleaf-forest",
  "tumbletwig-woods",
  "shiverpine-forest",
  "delving", // docs/design/delving.md
  // docs/design/time.md.
  "news-board",
  // docs/design/community.md.
  "community-center",
  "mailbox",
  // docs/design/animals.md.
  "barns",
  // docs/design/animals.md.
  "coops",
  // docs/design/casino.md.
  "casino",
  "slots",
  "blackjack",
  "solitaire",
  "hay-there", // docs/design/hay-there.md
  "tug-of-war", // docs/design/mini-games.md
  "dig-site",
  "chop-chop",
  "golf", // docs/design/golf.md
  "chess", // docs/design/chess.md
  "carrom", // docs/design/carrom.md
  "poker", // docs/design/poker.md
  "mexican-train", // docs/design/mexican-train.md
  "peachy-dash", // docs/design/peachy-dash.md
  "garden-snakes", // docs/design/garden-snakes.md
  "peachy-cart", // docs/design/peachy-cart.md
  "rooms", // docs/design/rooms.md
  // docs/design/dogs.md.
  "dogs",
  "dogs-black-tan",
  // docs/design/admin.md.
  "admin",
  // docs/design/news-board.md.
  "relationships",
  // docs/design/account.md.
  "share",
  "switch-farmer",
  // docs/ux/calendar.md.
  "calendar",
  // docs/design/dogs.md.
  "kennels",
  // docs/ux/misc.md.
  "dice",
  "life-counter",
  "updater",
  // docs/ux/workbench.md.
  "workbench",
  "kitchen",
  // docs/ux/smelters.md.
  "smelters",
  // docs/ux/creameries.md.
  "creamery",
  // docs/ux/alchemy.md and magic.md.
  "alchemy",
  "magic-table",
  // docs/ux/aquarium.md.
  "aquarium",
  // docs/ux/bonfire.md.
  "bonfire",
  // docs/ux/library.md: its sections' tiles, and the library icon that places all over the game link with.
  "lib-how-to-play",
  "lib-items",
  "lib-recipes",
  "lib-people",
  "lib-places",
  "lib-monsters",
  "lib-fishe-dex",
  "library",
  // docs/ux/math.md.
  "math",
] as const;
export type MenuIcon = (typeof MENU_ICONS)[number];

/** Energy and health, docs/design/player.md. */
export const STAT_ICONS = ["energy", "health"] as const;
export type StatIcon = (typeof STAT_ICONS)[number];

/** The night's moon and the blessing (docs/design/time.md), hearts (docs/design/news-board.md) and Hay There's bale. */
export const GAME_ICONS = ["moon", "blessing", "heart-full", "heart-empty", "hay-bale"] as const;
export type GameIcon = (typeof GAME_ICONS)[number];

/** People of Peachyville: Gill Netter, docs/design/town.md. */
export const PEOPLE_ICONS = RESIDENTS;
export type PersonIcon = Resident;

/** Their storefronts, docs/ux/app-shell.md SHELL-14: the launcher's Town tiles. */
export const SHOP_ICONS = PEOPLE_ICONS;

/** Action animation frames, docs/ux/design-system.md DS-9: 4 per action; and Hay There's hen, wing up, wing down and bonked. */
export const ANIM_ICONS = ["cast-1", "cast-2", "cast-3", "cast-4", "swing-1", "swing-2", "swing-3", "swing-4", "chop-1", "chop-2", "chop-3", "chop-4", "hen-1", "hen-2", "hen-3"] as const;
export type AnimIcon = (typeof ANIM_ICONS)[number];

/** Delving's monsters, docs/design/combat.md: frames 1 idle, 2 attack, 3 hit, 4 defeated. */
export const ENEMIES = ["rattlebones", "pond-serpent", "sasquatch"] as const;
export type Enemy = (typeof ENEMIES)[number] | BossId;
/** With the mine's bosses, docs/design/mine-bosses.md. */
export const ENEMY_ICONS = [...ENEMIES, ...BOSSES.map((b) => b.id)].flatMap((e) => [1, 2, 3, 4].map((n) => `${e}-${n}` as const));
export type EnemyIcon = (typeof ENEMY_ICONS)[number];

/** Field slot pictures, docs/design/farming.md: soil, a sprout, each crop growing and ripe. */
export const FIELD_ICONS = [
  "soil",
  "sprout",
  "strawberry-plant",
  "peach-plant",
  "pumpkin-plant",
  "coffee-beans-plant",
  "thistle-plant",
  "strawberry-ripe",
  "peach-ripe",
  "pumpkin-ripe",
  "coffee-beans-ripe",
  "thistle-ripe",
] as const;
export type FieldIcon = (typeof FIELD_ICONS)[number];

/** Item pictures that aren't one item each, docs/design/community.md: a medal's picture serves every tier. */
export const EXTRA_ITEM_ICONS = ["gold-medal", "silver-medal", "bronze-medal", "letter"] as const;

/** Inside a barn, docs/design/animals.md: an empty stall and the feeding trough. */
export const BARN_ICONS = ["stall", "trough", "trough-full"] as const; // trough-full: docs/design/animals.md

/** Animals, docs/design/animals.md. */
export const ANIMAL_ICONS = ["cow", "chicken", "cavalier", "cavalier-black-tan"] as const; // chicken: docs/design/animals.md; Cavaliers: docs/design/dogs.md
/** A spot in a kennel, docs/design/dogs.md: empty, or a Cavalier asleep in it. */
export const DOGBED_ICONS = ["empty", "dog", "dog-black-tan"] as const;
/** A kennel's trough, docs/design/dogs.md. */
export const DOG_ICONS = ["trough", "trough-full"] as const;
export type DogIcon = (typeof DOG_ICONS)[number];
export type DogBedIcon = (typeof DOGBED_ICONS)[number];

/** Inside a coop, docs/design/animals.md. */
export const COOP_ICONS = ["nest", "trough", "trough-full"] as const;
export type CoopIcon = (typeof COOP_ICONS)[number];
export type AnimalIcon = (typeof ANIMAL_ICONS)[number];
export type BarnIcon = (typeof BARN_ICONS)[number];

/** A smelter, docs/ux/smelters.md: cold, with a fire in it, and with an ingot ready. */
export const SMELTER_ICONS = ["empty", "lit", "ready"] as const;
export type SmelterIcon = (typeof SMELTER_ICONS)[number];

/** A creamery, docs/ux/creameries.md: empty, at work, and with something ready. */
export const CREAMERY_ICONS = ["empty", "working", "ready"] as const;
export type CreameryIcon = (typeof CREAMERY_ICONS)[number];

/** An alchemy stand, docs/ux/alchemy.md: empty, at work, and with a potion ready. */
export const ALCHEMY_ICONS = CREAMERY_ICONS;

/** The months, docs/design/time.md. */
export const MONTH_ICONS = ["sprong", "soomer", "fumble", "winturr"] as const;
export type MonthIcon = (typeof MONTH_ICONS)[number];

/** The skills, docs/design/skills.md (the user's art, 2026-12-19). */
export const SKILL_ICONS = ["fishing", "mining", "foraging", "farming", "ranching", "combat"] as const;
export type SkillIcon = (typeof SKILL_ICONS)[number];

export type IconName =
  | `dogbed-${DogBedIcon}`
  | `dog-${DogIcon}`
  | `skill-${SkillIcon}`
  | `menu-${MenuIcon}`
  | `stat-${StatIcon}`
  | `month-${MonthIcon}`
  | `game-${GameIcon}`
  | `person-${PersonIcon}`
  | `shop-${PersonIcon}`
  | `anim-${AnimIcon}`
  | `field-${FieldIcon}`
  | `enemy-${EnemyIcon}`
  | `barn-${BarnIcon}`
  | `animal-${AnimalIcon}`
  | `coop-${CoopIcon}`
  | `smelter-${SmelterIcon}`
  | `creamery-${CreameryIcon}`
  | `alchemy-${CreameryIcon}`
  | `item-${(typeof ITEMS)[number]["id"]}`
  | `item-${(typeof EXTRA_ITEM_ICONS)[number]}`
  | `farm-${(typeof FARM_ICONS)[number]["id"]}`;

/** Every icon the game uses. A test checks each has its file, and that there are no extras. */
export const ALL_ICONS: readonly string[] = [
  ...MENU_ICONS.map((id) => `menu-${id}`),
  ...STAT_ICONS.map((id) => `stat-${id}`),
  ...MONTH_ICONS.map((id) => `month-${id}`),
  ...GAME_ICONS.map((id) => `game-${id}`),
  ...PEOPLE_ICONS.map((id) => `person-${id}`),
  ...SHOP_ICONS.map((id) => `shop-${id}`),
  ...ANIM_ICONS.map((id) => `anim-${id}`),
  ...FIELD_ICONS.map((id) => `field-${id}`),
  ...ENEMY_ICONS.map((id) => `enemy-${id}`),
  ...BARN_ICONS.map((id) => `barn-${id}`),
  ...ANIMAL_ICONS.map((id) => `animal-${id}`),
  ...COOP_ICONS.map((id) => `coop-${id}`),
  ...SMELTER_ICONS.map((id) => `smelter-${id}`),
  ...CREAMERY_ICONS.map((id) => `creamery-${id}`),
  ...ALCHEMY_ICONS.map((id) => `alchemy-${id}`),
  ...ITEMS.filter(({ id }) => !clothesOf(id)).map(({ id }) => `item-${id}`), // clothes have the wardrobe's pictures
  ...EXTRA_ITEM_ICONS.map((id) => `item-${id}`),
  ...FARM_ICONS.map(({ id }) => `farm-${id}`),
  ...SKILL_ICONS.map((id) => `skill-${id}`),
  ...DOGBED_ICONS.map((id) => `dogbed-${id}`),
  ...DOG_ICONS.map((id) => `dog-${id}`),
];

/** Bigger pixel-art scenes (not 48 x 48), in /scenes/: the open places', then two frames for each closed seasonal one. */
export const SCENES = [...[POND, TUNNEL, WOODLAND, DUNGEON].map((p) => `${p.id}-1` as const), ...[...PONDS, ...TUNNELS, ...WOODLANDS].flatMap((p) => [`${p.id}-1`, `${p.id}-2`] as const)];
export type Scene = (typeof SCENES)[number];

/** The action stages (docs/ux/avatar.md AVATAR-23), written by scripts/make-stages.py. */
export const STAGE_PICTURES = { fishing: "/avatar/stages/fishing.webp", mining: "/avatar/stages/mining.webp", foraging: "/avatar/stages/foraging.webp" } as const;

/** The You, Your farm and Miscellaneous pages' location banners (SHELL-16), written by scripts/make-banners.py. */
export const FARM_BANNERS = {
  // The three activities' stages (ACT-1), and Delving with a farmer at it (DELVEUI-1); a battle has Delving's (BATTLEUI-1).
  pond: STAGE_PICTURES.fishing,
  tunnel: STAGE_PICTURES.mining,
  woodland: STAGE_PICTURES.foraging,
  delving: "/farm/delving-banner.webp",
  battle: "/farm/delving-banner.webp",
  farm: "/farm/farm-profile-banner.webp",
  plots: "/farm/plots-banner.webp",
  barns: "/farm/barns-banner.webp",
  coops: "/farm/coops-banner.webp",
  dogs: "/farm/dogs-banner.webp",
  mailbox: "/farm/mailbox-banner.webp",
  sleep: "/farm/sleep-banner.webp",
  calendar: "/farm/calendar-banner.webp",
  workbench: "/farm/workbench-banner.webp", // docs/ux/workbench.md
  kitchen: "/farm/kitchen-banner.webp",
  smelters: "/farm/smelters-banner.webp", // docs/ux/smelters.md
  creamery: "/farm/creamery-banner.webp", // docs/ux/creameries.md
  alchemy: "/farm/alchemy-banner.webp", // docs/ux/alchemy.md
  "magic-table": "/farm/magic-table-banner.webp", // docs/ux/magic.md
  aquarium: "/farm/aquarium-banner.webp", // docs/ux/aquarium.md
  bonfire: "/farm/bonfire-banner.webp", // docs/ux/bonfire.md
  // The You section (SHELL-14): Todos, the Bag, the Fishe-dex, Profile and Relationships.
  "fishe-dex": "/farm/fishe-dex-banner.webp",
  "empty-launcher": "/farm/todos-banner.webp",
  inventory: "/farm/bag-banner.webp",
  profile: "/farm/profile-banner.webp",
  relationships: "/farm/relationships-banner.webp",
  dice: "/farm/dice-banner.webp", // docs/ux/misc.md
  "life-counter": "/farm/life-counter-banner.webp",
  updater: "/farm/updater-banner.webp",
} as const;

/** LAYOUT-5: how far across a banner to look when the horizontal layout shows only a part of it, in percent; the middle if it isn't here.
 *  Optional: a new banner works without. Claude's picks. */
export const BANNER_FOCUS: Readonly<Record<string, number>> = {
  "/farm/todos-banner.webp": 49,
  "/farm/bag-banner.webp": 44,
  "/farm/fishe-dex-banner.webp": 34,
  "/farm/farm-profile-banner.webp": 27,
  "/farm/plots-banner.webp": 38,
  "/farm/barns-banner.webp": 28,
  "/farm/dogs-banner.webp": 8,
  "/farm/mailbox-banner.webp": 30,
  "/farm/calendar-banner.webp": 80,
  "/farm/sleep-banner.webp": 48,
  "/farm/updater-banner.webp": 23,
};

/** The town pages' location banners (SHELL-16), by page: the inside of each place. */
export const TOWN_BANNERS = {
  gill: "/town/town-gill.webp",
  rocky: "/town/town-rocky.webp",
  petunia: "/town/town-petunia.webp",
  marnie: "/town/town-marnie.webp",
  community: "/town/town-bonnie.webp",
  walter: "/town/town-walter.webp",
  brewce: "/town/town-brewce.webp",
  taylor: "/town/town-taylor.webp",
  daisy: "/town/town-daisy.webp",
  lola: "/town/town-lola.webp",
  guilds: "/town/town-buddy.webp",
  library: "/town/town-paige.webp",
  news: "/town/town-news-board.webp",
} as const;

/** The casino games' own pictures, docs/ux/art.md: neither icons nor scenes. */
export const GAME_PICTURES = { hayThere: "/games/hay-there-background.png" } as const;

/** The mini games' pictures (docs/design/mini-games.md), written by scripts/make-mini-games.py. Never loaded up front: a game reads its own. */
const mini = (id: string) => `/games/mini/${id}.webp`;
export const MINI_PICTURES = {
  water: mini("tug-water"),
  shadow: mini("tug-shadow"),
  bobber: mini("tug-bobber"),
  wall: mini("dig-wall"),
  rock: [mini("dig-rock-1"), mini("dig-rock-2"), mini("dig-rock-3")],
  forest: mini("chop-forest"),
  trunk: mini("chop-trunk"),
  branch: mini("chop-branch"),
  stump: mini("chop-stump"),
  hive: mini("chop-hive"),
} as const;

/** Golf's pictures (docs/design/golf.md), written by scripts/make-golf.py. The game reads its own when it's picked. */
const golf = (id: string) => `/games/golf/${id}.webp`;
export const GOLF_PICTURES = {
  ground: { spring: golf("ground-spring"), summer: golf("ground-summer"), fall: golf("ground-fall"), winter: golf("ground-winter") },
  balls: {
    peach: golf("ball-peach"),
    blueberry: golf("ball-blueberry"),
    lemon: golf("ball-lemon"),
    plum: golf("ball-plum"),
    cherry: golf("ball-cherry"),
    watermelon: golf("ball-watermelon"),
    coconut: golf("ball-coconut"),
    blackberry: golf("ball-blackberry"),
  },
  things: {
    rail: golf("rail"),
    post: golf("post"),
    hole: golf("hole"),
    flag: golf("flag"),
    hay: golf("hay"),
    pond: golf("pond"),
    soil: golf("soil"),
    leaves: golf("leaves"),
    ice: golf("ice"),
    pot: golf("pot"),
    crate: golf("crate"),
    snowman: golf("snowman"),
  },
} as const;

/** Chess's, carrom's and poker's pictures, written by scripts/make-table-games.py. */
const table = (id: string) => `/games/${id}.webp`;
export const CHESS_PICTURES = {
  light: { k: table("chess/light-king"), q: table("chess/light-queen"), r: table("chess/light-rook"), b: table("chess/light-bishop"), n: table("chess/light-knight"), p: table("chess/light-pawn") },
  dark: { k: table("chess/dark-king"), q: table("chess/dark-queen"), r: table("chess/dark-rook"), b: table("chess/dark-bishop"), n: table("chess/dark-knight"), p: table("chess/dark-pawn") },
  square: { light: table("chess/square-light"), dark: table("chess/square-dark") },
  /** Behind chess and carrom. */
  table: table("chess/table"),
} as const;
export const CARROM_PICTURES = {
  board: table("carrom/board"),
  pieces: { queen: table("carrom/queen"), white: table("carrom/white"), black: table("carrom/black") },
  strikers: { "orange-peach": table("carrom/orange-peach"), "teal-leaf": table("carrom/teal-leaf"), "orange-sun": table("carrom/orange-sun"), "teal-star": table("carrom/teal-star") },
} as const;
export const POKER_PICTURES = {
  table: table("poker/table"),
  dealer: table("poker/dealer"),
  chips: { red: table("poker/red"), orange: table("poker/orange"), yellow: table("poker/yellow"), green: table("poker/green"), teal: table("poker/teal"), blue: table("poker/blue"), purple: table("poker/purple"), black: table("poker/black") },
} as const;

/** Peachy Cart (docs/design/peachy-cart.md), written by scripts/make-peachy-cart.py: six angles of each cart in a row, its face for the picker, and the orchard. */
const fruitPictures = (path: string) => {
  const at = (fruit: string) => table(`${path}-${fruit}`);
  return { peach: at("peach"), blueberry: at("blueberry"), lemon: at("lemon"), plum: at("plum"), cherry: at("cherry"), watermelon: at("watermelon"), coconut: at("coconut"), blackberry: at("blackberry") };
};
export const CART_PICTURES = { carts: fruitPictures("cart/cart"), faces: fruitPictures("cart/face"), tree: table("cart/tree"), sky: table("cart/sky"), grass: table("cart/grass"), dirt: table("cart/dirt") };

/** Mexican Train (docs/design/mexican-train.md), written by scripts/make-mexican-train.py: the engines, their cabs for the picker, a blank domino, and the rest. */
export const TRAIN_PICTURES = {
  engines: fruitPictures("train/engine"),
  mexican: table("train/engine-mexican"),
  faces: fruitPictures("train/face"),
  domino: table("train/domino"),
  back: table("train/back"),
  station: table("train/station"),
  signal: { open: table("train/signal-open"), closed: table("train/signal-closed") },
};

/** Peachy Dash (docs/design/peachy-dash.md), written by scripts/make-peachy-dash.py: six poses of each runner in a row, three of the beetle and the crow. */
export const DASH_PICTURES = {
  runners: fruitPictures("dash/run"),
  faces: fruitPictures("dash/face"),
  things: { beetle: table("dash/beetle"), crow: table("dash/crow"), hay: table("dash/hay"), thorns: table("dash/thorns"), crate: table("dash/crate"), platform: table("dash/platform"), finish: table("dash/finish"), flagDown: table("dash/flag-down"), flagUp: table("dash/flag-up"), grass: table("dash/grass"), dirt: table("dash/dirt"), far: table("dash/far"), near: table("dash/near") },
};

/** Garden Snakes (docs/design/garden-snakes.md), written by scripts/make-garden-snakes.py: each snake's head, eating, dizzy, two body pieces and tail in a row. */
const snakePictures = (path: string) => {
  const at = (snake: string) => table(`${path}${snake}`);
  return { red: at("red"), orange: at("orange"), yellow: at("yellow"), green: at("green"), white: at("white"), blue: at("blue"), purple: at("purple"), pink: at("pink") };
};
export const SNAKE_PICTURES = {
  snakes: snakePictures("snakes/"),
  faces: snakePictures("snakes/face-"),
  field: { ground: table("snakes/ground"), edge: table("snakes/edge"), corner: table("snakes/corner") },
};
/** The controls under one's thumbs (docs/ux/thumbs.md), by the same script. */
export const CONTROL_PICTURES = { ring: table("controls/ring"), knob: table("controls/knob"), boost: table("controls/boost") } as const;

/** The aquarium's tank, its full-screen one and a bubble (docs/ux/aquarium.md), written by scripts/make-aquarium.py. */
export const AQUARIUM_PICTURES = { tank: "/aquarium/tank.webp", tall: "/aquarium/tank-tall.webp", bubble: "/aquarium/bubble.webp" } as const;

/** The bonfire's clearing, its full-screen one and its four flames (docs/ux/bonfire.md), written by scripts/make-bonfire.py. */
export const BONFIRE_PICTURES = {
  scene: "/bonfire/scene.webp",
  tall: "/bonfire/scene-tall.webp",
  flame1: "/bonfire/flame-1.webp",
  flame2: "/bonfire/flame-2.webp",
  flame3: "/bonfire/flame-3.webp",
  flame4: "/bonfire/flame-4.webp",
} as const;

/** The avatar's sheets by name (src/avatarLook.ts sheetsOf), written by scripts/make-avatar.py and make-headwear.py. Never loaded up front: an outfit's are read when it's worn (AVATAR-9). */
export const avatarSheet = (name: string) => `/avatar/${name}.webp`;
/** The farmer wearing something, for its button and in the Bag, written by scripts/make-wear-icons.ts. */
export const wearIcon = (slot: string, id: string) => `/avatar/${slot}/${id}-icon.webp`;

/** Solitaire's table, what's painted on it and its buttons (docs/ux/solitaire.md), written by scripts/make-solitaire.py. */
export const SOLITAIRE_PICTURES = {
  felt: "/solitaire/felt.webp",
  lantern: "/solitaire/lantern.webp",
  cat: "/solitaire/cat.webp",
  undo: "/solitaire/undo.webp",
  hint: "/solitaire/hint.webp",
  newGame: "/solitaire/new-game.webp",
} as const;

/** The playing cards (docs/ux/cards.md), written by scripts/make-cards.py. */
export const CARD_BACK = "/cards/back.webp";
const CARD_ANIMALS = ["cow", "hen", "pig", "dog"] as const;
const PAINTED_RANKS = ["ace", "jack", "queen", "king"] as const;
export type CardAnimal = (typeof CARD_ANIMALS)[number];
export const suitPicture = (animal: CardAnimal) => `/cards/suit-${animal}.webp`;
export const cardPicture = (rank: (typeof PAINTED_RANKS)[number], animal: CardAnimal) => `/cards/${rank}-${animal}.webp`;
export const CARD_PICTURES: readonly string[] = [CARD_BACK, ...CARD_ANIMALS.flatMap((a) => [suitPicture(a), ...PAINTED_RANKS.map((r) => cardPicture(r, a))])];

/** The Dice page's dice and the parchment they land on (docs/ux/misc.md), written by scripts/make-dice.py. */
export const diePicture = (sides: number) => `/dice/d${sides}.webp`;
export const PARCHMENT_PICTURE = "/dice/parchment.webp";

/** The launcher button's four tiles (SHELL-14), written by scripts/make-banners.py: bigger than an icon, to stay sharp. */
export const FARM_MENU_PICTURE = "/farm/farm-menu.webp";

/** The farm behind the game on wide screens (SHELL-23), written by scripts/make-backdrops.py. Never loaded up front: phones don't show it (SHELL-25). */
export const BACKDROPS: Record<Month, string> = {
  sprong: "/backdrops/sprong.webp",
  soomer: "/backdrops/soomer.webp",
  fumble: "/backdrops/fumble.webp",
  winturr: "/backdrops/winturr.webp",
};

/** Every picture the game loads up front (DS-6): the icons and the location banners. */
export const PRELOAD_IMAGES: readonly string[] = [...ALL_ICONS.map((id) => `/icons/${id}.png`), ...new Set(Object.values(FARM_BANNERS)), ...Object.values(TOWN_BANNERS), ...Object.values(GAME_PICTURES), ...Object.values(AQUARIUM_PICTURES), ...Object.values(BONFIRE_PICTURES), ...balance.misc.dice.map(diePicture), PARCHMENT_PICTURE, ...Object.values(SOLITAIRE_PICTURES), ...CARD_PICTURES, FARM_MENU_PICTURE];

/** What the places that work with no connection show (docs/ux/offline.md OFF-7): Shelf Help has every item's icon. */
export const OFFLINE_PICTURES: readonly string[] = [
  ...ALL_ICONS.map((id) => `/icons/${id}.png`),
  ...CLOTHES.map(({ slot, id }) => wearIcon(slot, id)),
  FARM_BANNERS.dice,
  FARM_BANNERS["life-counter"],
  TOWN_BANNERS.library,
  ...CARD_PICTURES,
  ...balance.misc.dice.map(diePicture),
  PARCHMENT_PICTURE,
  ...Object.values(SOLITAIRE_PICTURES),
];

export function iconSrc(name: IconName): string {
  return `/icons/${name}.png`;
}

/** Icon ids that come from the server or shared lists as plain strings. */
export const menuIcon = (id: MenuIcon) => iconSrc(`menu-${id}`);
export const fieldIcon = (id: FieldIcon) => iconSrc(`field-${id}`);
export const enemyIcon = (id: EnemyIcon) => iconSrc(`enemy-${id}`);
export const dogIcon = (id: DogIcon) => iconSrc(`dog-${id}`);
export const animIcon = (id: AnimIcon) => iconSrc(`anim-${id}`);
export const personIcon = (id: PersonIcon) => iconSrc(`person-${id}`);
export const shopIcon = (id: PersonIcon) => iconSrc(`shop-${id}`);
export const gameIcon = (id: GameIcon) => iconSrc(`game-${id}`);
export const monthIcon = (id: MonthIcon) => iconSrc(`month-${id}`);
export const statIcon = (id: StatIcon) => iconSrc(`stat-${id}`);
export const skillPicture = (id: SkillIcon) => iconSrc(`skill-${id}`); // docs/design/skills.md
export const dogBedIcon = (id: DogBedIcon) => iconSrc(`dogbed-${id}`); // docs/design/dogs.md
export const barnIcon = (id: BarnIcon) => iconSrc(`barn-${id}`);
export const animalIcon = (id: AnimalIcon) => iconSrc(`animal-${id}`);
export const coopIcon = (id: CoopIcon) => iconSrc(`coop-${id}`);
export const smelterIcon = (id: SmelterIcon) => iconSrc(`smelter-${id}`);
export const creameryIcon = (id: CreameryIcon) => iconSrc(`creamery-${id}`);
export const alchemyIcon = (id: CreameryIcon) => iconSrc(`alchemy-${id}`);
/** An item's picture: a piece of clothing's is its wardrobe button's, and every tier of a medal shares its colour's picture (docs/design/community.md). */
export function itemIcon(id: string): string {
  const clothes = clothesOf(id);
  return clothes ? wearIcon(clothes.slot, id) : `/icons/item-${itemPicture(id as BagItemId)}.png`;
}
export const farmIcon = (id: string) => `/icons/farm-${id}.png`;
