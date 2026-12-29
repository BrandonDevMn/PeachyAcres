import { fieldIcon, menuIcon, personIcon, shopIcon } from "./icons";
import { DUNGEON } from "@shared/delving";
import type { Pond } from "@shared/ponds";
import type { Tunnel } from "@shared/tunnels";
import type { Woodland } from "@shared/woodlands";

// Every page, its name, picture and parent: docs/ux/app-shell.md (SHELL-1, SHELL-6). Pages the
// launcher opens have no parent; deep pages go Back to theirs.

export type Page = "empty-launcher" | "farm" | "sleep" | "pond" | "gill" | "tunnel" | "rocky" | "petunia" | "woodland" | "delving" | "marnie" | "news" | "relationships" | "community" | "mailbox" | "calendar" | "workbench" | "kitchen" | "smelters" | "creamery" | "alchemy" | "magic-table" | "aquarium" | "bonfire" | "plots" | "plot" | "walter" | "brewce" | "barns" | "barn" | "daisy" | "taylor" | "admin" | "admin-player" | "admin-log" | "coops" | "coop" | "lola" | "slots" | "blackjack" | "solitaire" | "hay-there" | "tug-of-war" | "dig-site" | "chop-chop" | "room" | "dogs" | "guilds" | "guild" | "guild-member" | "guild-aquarium" | "library" | "library-topic" | "battle" | "inventory" | "fishe-dex" | "sell" | "profile" | "settings" | "farmers" | "updater" | "dice" | "life-counter";

export interface PageConfig {
  /** The title in the top bar. */
  name: string;
  /** What a Town place is (TOWN-1): its tile's label, and found by search (SHELL-19). */
  tagline?: string;
  iconSrc: string;
  /** Where Back goes; only deep pages have one (SHELL-6). */
  parent?: Page;
}

/** The peach app icon, for a page with no picture of its own. */
export const APP_ICON = "/icon-192.png";

export const PAGES: Record<Page, PageConfig> = {
  "empty-launcher": { name: "Todos", iconSrc: menuIcon("todos") }, // SHELL-15
  // The farm page takes its name and picture from the player's farm; see farmMenu().
  farm: { name: "Your farm", iconSrc: "" },
  sleep: { name: "Sleep", iconSrc: menuIcon("sleep") },
  // The pond, tunnel and woodland take the open place's name and picture (docs/design/gathering.md).
  pond: { name: "Pond", iconSrc: menuIcon("fishing") },
  tunnel: { name: "Tunnel", iconSrc: menuIcon("mining") },
  woodland: { name: "Woodland", iconSrc: menuIcon("foraging") },
  delving: { name: DUNGEON.name, iconSrc: menuIcon(DUNGEON.picture) }, // docs/ux/delving.md
  gill: { name: "Off the Hook", tagline: "Fishmonger", iconSrc: shopIcon("gill") },
  rocky: { name: "Rock Bottom", tagline: "Rocks & jewels", iconSrc: shopIcon("rocky") },
  petunia: { name: "Seed You Later", tagline: "Seeds & crops", iconSrc: shopIcon("petunia") },
  marnie: { name: "Bone to Pick", tagline: "Monster hunter", iconSrc: shopIcon("marnie") },
  community: { name: "All Together Now", tagline: "Community center", iconSrc: shopIcon("bonnie") }, // docs/design/community.md
  walter: { name: "Nailed It", tagline: "Carpenter", iconSrc: shopIcon("walter") }, // docs/design/animals.md
  brewce: { name: "Brewitched", tagline: "Wizard's Workshop", iconSrc: shopIcon("brewce") }, // docs/design/town.md
  daisy: { name: "The Moo-tique", tagline: "Farm animals", iconSrc: shopIcon("daisy") }, // docs/design/animals.md
  taylor: { name: "Seams Right", tagline: "Clothier", iconSrc: shopIcon("taylor") }, // docs/design/town.md
  lola: { name: "The Lucky Peach", tagline: "Casino", iconSrc: shopIcon("lola") }, // docs/design/casino.md
  guilds: { name: "Join the Club", tagline: "Guild hall", iconSrc: shopIcon("buddy") }, // docs/design/guilds.md
  library: { name: "Shelf Help", tagline: "Library", iconSrc: shopIcon("paige") }, // docs/design/library.md
  news: { name: "News Board", tagline: "Jobs & updates", iconSrc: menuIcon("news-board") }, // docs/design/time.md
  mailbox: { name: "Mailbox", iconSrc: menuIcon("mailbox") }, // docs/design/community.md
  calendar: { name: "Calendar", iconSrc: menuIcon("calendar") }, // docs/ux/calendar.md
  plots: { name: "Plots", iconSrc: fieldIcon("soil") }, // docs/design/farming.md
  barns: { name: "Barns", iconSrc: menuIcon("barns") }, // docs/design/animals.md
  coops: { name: "Coops", iconSrc: menuIcon("coops") }, // docs/design/animals.md
  dogs: { name: "Kennels", iconSrc: menuIcon("kennels") }, // docs/design/dogs.md
  workbench: { name: "Workbench", iconSrc: menuIcon("workbench") }, // docs/ux/workbench.md
  kitchen: { name: "Kitchen", iconSrc: menuIcon("kitchen") }, // docs/ux/workbench.md
  smelters: { name: "Smelters", iconSrc: menuIcon("smelters") }, // docs/ux/smelters.md
  creamery: { name: "Creamery", iconSrc: menuIcon("creamery") }, // docs/ux/creameries.md
  alchemy: { name: "Alchemy", iconSrc: menuIcon("alchemy") }, // docs/ux/alchemy.md
  "magic-table": { name: "Magic Table", iconSrc: menuIcon("magic-table") }, // docs/ux/magic.md
  aquarium: { name: "Aquarium", iconSrc: menuIcon("aquarium") }, // docs/ux/aquarium.md
  bonfire: { name: "Bonfire", iconSrc: menuIcon("bonfire") }, // docs/ux/bonfire.md
  inventory: { name: "Bag", iconSrc: menuIcon("inventory") },
  "fishe-dex": { name: "Fishe-dex", iconSrc: menuIcon("lib-fishe-dex") }, // docs/ux/fishe-dex.md
  profile: { name: "Profile", iconSrc: menuIcon("profile") },
  relationships: { name: "Relationships", iconSrc: menuIcon("relationships") }, // docs/design/news-board.md
  settings: { name: "Settings", iconSrc: menuIcon("settings") },
  dice: { name: "Dice", iconSrc: menuIcon("dice") }, // docs/ux/misc.md
  "life-counter": { name: "Life Counter", iconSrc: menuIcon("life-counter") }, // docs/ux/misc.md
  solitaire: { name: "Solitaire", iconSrc: menuIcon("solitaire") }, // docs/ux/solitaire.md
  updater: { name: "Updater", iconSrc: menuIcon("updater") }, // docs/ux/misc.md
  admin: { name: "Admin", iconSrc: menuIcon("admin") }, // docs/design/admin.md: its own icon
  // docs/design/combat.md: no Back and no launcher; a battle ends by winning, running or losing.
  battle: { name: "Battle", iconSrc: menuIcon(DUNGEON.picture) },
  // Deep pages (SHELL-6).
  sell: { name: "Sell", iconSrc: menuIcon("inventory"), parent: "gill" }, // named after the shopkeeper, and Back goes to their shop (BAG-11)
  plot: { name: "Plot", iconSrc: fieldIcon("soil"), parent: "plots" }, // see plotMenu()
  barn: { name: "Barn", iconSrc: menuIcon("barns"), parent: "barns" }, // see barnMenu()
  coop: { name: "Coop", iconSrc: menuIcon("coops"), parent: "coops" }, // see coopMenu()
  guild: { name: "Guild", iconSrc: personIcon("buddy"), parent: "guilds" }, // named after the guild
  "guild-member": { name: "Member", iconSrc: personIcon("buddy"), parent: "guild" }, // named after them
  "guild-aquarium": { name: "Aquarium", iconSrc: menuIcon("aquarium"), parent: "guild-member" }, // named after them (GUILDUI-10)
  "library-topic": { name: "Shelf Help", iconSrc: personIcon("paige"), parent: "library" }, // named after the topic
  slots: { name: "Slots", iconSrc: menuIcon("slots"), parent: "lola" },
  blackjack: { name: "Blackjack", iconSrc: menuIcon("blackjack"), parent: "lola" },
  "hay-there": { name: "Hay There", iconSrc: menuIcon("hay-there"), parent: "lola" }, // docs/design/hay-there.md
  "tug-of-war": { name: "Tug of War", iconSrc: menuIcon("tug-of-war"), parent: "lola" }, // docs/design/mini-games.md
  "dig-site": { name: "Dig Site", iconSrc: menuIcon("dig-site"), parent: "lola" },
  "chop-chop": { name: "Chop Chop", iconSrc: menuIcon("chop-chop"), parent: "lola" },
  room: { name: "Your room", iconSrc: menuIcon("rooms"), parent: "lola" }, // docs/design/rooms.md
  "admin-player": { name: "Player", iconSrc: menuIcon("settings"), parent: "admin" },
  "admin-log": { name: "Recent changes", iconSrc: menuIcon("settings"), parent: "admin" },
  farmers: { name: "Who's playing?", iconSrc: menuIcon("switch-farmer"), parent: "settings" }, // docs/design/account.md
};

/** The farm page, named after the player's farm. */
export function farmMenu(farm: { name: string; iconSrc: string }): PageConfig {
  return { name: farm.name, iconSrc: farm.iconSrc };
}

/** The pond, tunnel and woodland (docs/design/gathering.md). */
export const pondMenu = (pond: Pond): PageConfig => ({ name: pond.name, iconSrc: menuIcon(pond.picture) });
export const tunnelMenu = (tunnel: Tunnel): PageConfig => ({ name: tunnel.name, iconSrc: menuIcon(tunnel.picture) });
export const woodlandMenu = (woodland: Woodland): PageConfig => ({ name: woodland.name, iconSrc: menuIcon(woodland.picture) });

/** A plot's, a barn's and a coop's page, named after its number. */
export const plotMenu = (plot: number): PageConfig => ({ ...PAGES.plot, name: `Plot ${plot}` });
export const barnMenu = (barn: number): PageConfig => ({ ...PAGES.barn, name: `Barn ${barn}` });
export const coopMenu = (coop: number): PageConfig => ({ ...PAGES.coop, name: `Coop ${coop}` });

/** How the Back button to each parent reads (SHELL-2). */
export const BACK_TO: Partial<Record<Page, string>> = {
  plots: "Back to Plots",
  barns: "Back to Barns",
  coops: "Back to Coops",
  gill: "Back to Off the Hook",
  rocky: "Back to Rock Bottom",
  petunia: "Back to Seed You Later",
  marnie: "Back to Bone to Pick",
  "guild-member": "Back to their profile",
  walter: "Back to Nailed It",
  daisy: "Back to The Moo-tique",
  brewce: "Back to Brewitched",
  taylor: "Back to Seams Right",
  lola: "Back to The Lucky Peach",
  library: "Back to Shelf Help",
  guilds: "Back to Join the Club",
  guild: "Back to the guild",
  admin: "Back to Admin",
  settings: "Back to settings",
};

/** The townspeople's bios, in the user's words: the Talk tab (TOWNUI-8). */
export const TOWN_BIOS: Record<string, string> = {
  gill: "A jolly, slightly fish-smelling merchant who buys anything with fins. Gill claims to have caught a fish bigger than the town hall, though the story gets longer every time he tells it. Nobody knows what he does with all the fish he buys, and nobody really wants to ask.",
  rocky: "An eccentric geologist who insists every rock has feelings. He buys stone and precious jewels, keeps a pet pebble named Gerald, and gets unreasonably excited about shiny objects.",
  petunia: "A cheerful, eccentric gardener who sells seeds and buys freshly harvested crops. Petunia talks to her plants, gives her pumpkins names, and insists that gossip helps vegetables grow faster. She has a suspicious amount of dirt in her pockets and considers Winter a personal insult.",
  marnie: "A cheerful collector of curious critter keepsakes, Marnie loves the stories behind every find. She insists every bone has a funny story and keeps a tiny sweater knitted from Sasquatch fluff on display. Nobody has the heart to tell her it only has one sleeve.",
  walter: "Walter is a good-natured carpenter who believes anything can be fixed with a hammer, a few nails and a cup of tea. He insists on giving every barn he builds a name and quietly wishes it good luck before leaving. His own garden shed has been under construction for eleven years.",
  brewce: "Brewce came to Peachy Acres to perfect his potion recipes, but mostly perfected his apple crumble. He insists that every spell needs a pinch of magic and every wizard needs a good nap. His hat is enchanted to remember where he left his glasses, which would be helpful if he could remember where he left his hat. He runs Brewitched with a kettle on the boil and a very strict no-frog-in-the-teacup policy.",
  daisy: "Daisy is a cheerful livestock dealer who knows every cow in Peachyville by name, birthday and favorite snack. She insists that happy cows produce happier milk and reads them bedtime stories whenever business is slow. Her favorite cow, Pudding, has been employee of the month for six consecutive years.",
  taylor: "Taylor Hemmings believes the best outfit is whatever makes you feel like yourself. They love helping neighbors find their favorite colors, and they're known for giving their shop mirror a little pep talk. Taylor never passes up a stray button because, as they insist, buttons are jacket seeds.",
  lola: "Lola Stakes runs Peachyville's pocket-sized casino, where the lamps are warm, the cards are clean, and nobody is allowed to glare at the dice. She remembers every neighbor's favorite snack but routinely forgets where she put the key to the till. Lola claims luck is just good manners with sparkles on it. Secretly, she turns every chair one inch clockwise before opening because she is convinced the building prefers it that way.",
  buddy: "Buddy has never met a stranger. He carries the spare keys to every clubhouse in Peachyville, knows forty-one secret handshakes, and cries at every new guild's first meeting. He once started a club for people who don't like clubs. It has the best attendance in town.",
  paige: "Paige has read every book in Peachyville twice, including the ones about soil. She whispers even when she's outdoors, uses a pressed leaf as a bookmark, and always has a pencil lost somewhere in her hair. She never charges late fees, but she does look very disappointed.",
  bonnie: "Bonnie is an enthusiastic community organizer who believes anything can be accomplished with teamwork, a clipboard and a plate of cookies. She keeps a scrapbook of every town achievement and insists on throwing a celebration whenever someone donates the first log of the week. Her emergency confetti cupboard is considerably larger than her actual office.",
};

export const SOURCE_CODE_URL = "https://github.com/BrandonDevMn/PeachyAcres";
