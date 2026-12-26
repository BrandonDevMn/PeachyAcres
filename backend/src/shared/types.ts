import type { Avatar } from "./avatar";
import type { BagItemId } from "./items";

// Request/response types shared with the frontend.

export interface HealthResponse {
  ok: true;
  db: boolean;
}

// Passkey sign-in, docs/tech/backend.md (BE-19 to BE-23).

export interface SignedInResponse {
  signedIn: true;
  /** docs/design/admin.md: true for an admin, who sees the Admin panel; left out for everyone else. */
  admin?: true;
}


// Several farmers for one passkey, docs/design/account.md.

/** How a farmer looks to everyone, docs/ux/avatar.md (AVATAR-8, AVATAR-29). Always sent by the server. */
export interface Looks {
  avatar: Avatar;
  /** The armor in use, when Show armor is on. */
  armor: BagItemId | null;
}

export interface Farmer extends Looks {
  /** Names it in a switch; only ever one of the player's own. */
  id: string;
  userName: string;
  iconId: string;
  level: number;
  /** Null until its farm is set up. */
  farmName: string | null;
  /** The one being played. */
  current: boolean;
}

/** GET /api/v1/me/farmers, and the answer to making (POST) or switching to (POST /switches) one. */
export interface FarmersResponse {
  farmers: Farmer[];
  max: number;
}

/** DELETE /api/v1/me when other farmers are left (200): the session is on one of them. With none left it's a 204. */
export interface FarmerDeletedResponse {
  farmersLeft: number;
}

// Character creation, docs/design/player.md.

export interface Character {
  userName: string;
  iconId: string;
  /** Energy and health, docs/design/player.md. Always sent by the server; optional so older pages still fit. */
  stats?: PlayerStats;
  /** The player's own date, docs/design/time.md. Always sent by the server; optional for older pages. */
  date?: GameDate;
  /** docs/design/player.md: the character level. Always sent by the server; optional for older pages. */
  level?: number;
  /** docs/design/player.md: the sum of the skill levels, and the sum the next character level needs. */
  levelProgress?: { sum: number; next: number };
  /** docs/ux/avatar.md: the avatar's outfit, once the player has saved one. */
  avatar?: Avatar;
}

/** The answer to PUT /me/character/avatar. */
export interface AvatarResponse {
  avatar: Avatar;
}

// Energy and health, docs/design/player.md.

export interface Stat {
  current: number;
  max: number;
}

export interface PlayerStats {
  energy: Stat;
  health: Stat;
}

// Fishing, docs/design/gathering.md.

export interface CastRequest {
  /** A seasonal pond (docs/design/gathering.md); "trout-pond" is kept for old pages. Any of them means the pond that's open (GATHER-7). */
  spotId: import("./ponds").PondId | "trout-pond";
  /** Only old pages send it, and it's ignored: fishing has no stages (FISH-1). */
  stage?: StageAt;
}

/** GET /api/v1/me/fish: every fish they've ever had (FISH-10). */
export interface FishResponse {
  had: import("./fish").FishId[];
}

/** FISH-10: in an answer that put a fish in the Bag some other way than a cast: the ones that are their first. */
export interface NewFish {
  newFish?: import("./fish").FishId[];
}

export interface CastResponse extends ToolsAfter {
  /** The d100 roll, 1 to 100. */
  roll: number;
  /** Kept for old pages (GATHER-7): always null. */
  d6: number | null;
  /** FISH-5: the one fish caught, or null. */
  catch: import("./items").InventoryItem | null;
  /** The same as a list, empty on a miss. Optional for older servers. */
  finds?: import("./items").InventoryItem[];
  /** FISH-3: how rare the catch is; left out on a miss. */
  rarity?: import("./fish").Rarity;
  /** FISH-10: the first of this fish they've ever had. Left out otherwise, and by older servers. */
  first?: true;
  /** Energy and health after the cast. */
  stats: PlayerStats;
  /** docs/design/combat.md: a battle that started instead of a find. Nothing starts one until there are bosses (COMBAT-1). */
  battle?: Battle;
  /** docs/design/skills.md: the skill this earned XP in, after it. */
  skill?: SkillGain;
  /** docs/design/player.md: the character level after this. */
  characterLevel?: CharacterLevelGain;
}

// Gill Netter, docs/design/town.md.

export interface GillResponse {
  /** What the merchant pays per item, in Peachies. */
  prices: { itemId: import("./items").ItemId; price: number }[];
  /** What the merchant sells, and for how much (docs/design/town.md). Optional for older servers. */
  stock?: { itemId: import("./items").ItemId; price: number }[];
}

export interface PurchaseRequest {
  itemId: import("./items").ItemId;
  /** How many, 1 to 99 (docs/design/town.md). Optional: 1. Starter tools are one at a time. */
  quantity?: number;
}

export interface PurchaseResponse extends ToolsAfter {
  itemId: import("./items").ItemId;
  quantity: number;
  goldSpent: number;
  /** The backpack after the purchase. */
  items: import("./items").InventoryItem[];
}

export interface SaleRequest {
  itemId: import("./items").ItemId;
  /** How many to sell: 1 or more. */
  quantity: number;
}

export interface SaleResponse {
  itemId: import("./items").ItemId;
  quantity: number;
  goldEarned: number;
  /** The backpack after the sale. */
  items: import("./items").InventoryItem[];
}

/** Any town buyer's prices: Gill (docs/design/town.md) and Rocky (docs/design/town.md). */
export type MerchantResponse = GillResponse;

// Mining, docs/design/gathering.md.

export interface SwingRequest {
  tunnelId: import("./tunnels").TunnelId;
  /** STAGE-7: a stage reached; left out, the furthest one. */
  stage?: StageAt;
}

export interface SwingResponse extends ToolsAfter {
  /** The d100 roll, 1 to 100 (not shown on screen). */
  roll: number;
  /** Kept for old pages (GATHER-7): always null. */
  d10: number | null;
  /** Kept for old pages (docs/tech/backend.md): mining no longer rolls a d6, so always null. */
  d6: number | null;
  /** The main item found (Stone or Oak Wood), or null. Old pages read only this. */
  find: import("./items").InventoryItem | null;
  /** GATHER-5: everything the find brought, the main item first; empty on a miss. Optional for older servers. */
  finds?: import("./items").InventoryItem[];
  stats: PlayerStats;
  /** docs/design/combat.md: a battle that started instead of a find. Nothing starts one until there are bosses (COMBAT-1). */
  battle?: Battle;
  /** docs/design/skills.md: the skill this earned XP in, after it. */
  skill?: SkillGain;
  /** docs/design/player.md: the character level after this. */
  characterLevel?: CharacterLevelGain;
  /** docs/design/stages.md: on a find, the stage after it. */
  stage?: StageGain;
}

// Battles, docs/design/combat.md.

/** Delving's monsters. */
export type MonsterId = "rattlebones" | "pond-serpent" | "sasquatch";
export type EnemyId = MonsterId | import("./bosses").BossId;
export type BattleStatus = "active" | "won" | "fled" | "lost";

export interface Battle {
  id: string;
  enemy: EnemyId;
  /** Where it started. */
  placeId: string;
  /** The monster's level (DELVE-4); left out for a mine boss, and for a battle from before there were levels. */
  level?: number;
  enemyHp: number;
  enemyHpMax: number;
  /** Turns taken so far; a turn request names the one it was shown. */
  turn: number;
  status: BattleStatus;
}

export type BattleEvent =
  /** COMBAT-19, COMBAT-20: `spell` is the scroll it came from, when not a Sword; `element` is the Sword's (MAGIC-10); `weak` when the enemy is weak to it. */
  | { type: "you_hit"; amount: number; spell?: import("./items").ItemId; element?: import("./magic").Element; weak?: true }
  /** `move` is left out only in answers saved before there were moves. */
  | { type: "enemy_hit"; amount: number; move?: import("./combat").MoveId }
  /** COMBAT-13. */
  | { type: "you_miss"; spell?: import("./items").ItemId }
  | { type: "enemy_miss"; move: import("./combat").MoveId }
  /** COMBAT-15: both totals; only a fight's first events have it. */
  | { type: "initiative"; you: number; enemy: number; first: "you" | "enemy" }
  /** docs/design/combat.md COMBAT-7: what eating really added. */
  | { type: "ate"; itemId: import("./items").ItemId; health: number; energy: number }
  | { type: "escaped" }
  /** Only in answers saved before Run always worked (COMBAT-6). */
  | { type: "no_escape" }
  | { type: "won"; drop: import("./items").ItemId }
  | { type: "lost" };

/** GET /api/v1/me/delving, docs/design/delving.md: the deepest level open. */
export interface DelvingResponse {
  deepest: number;
}
/** POST /api/v1/me/delving/fights: at a level already reached; without one, the deepest. */
export interface DelveFightRequest {
  level?: number;
}
export interface DelveFightResponse extends ToolsAfter {
  battle: Battle;
  /** COMBAT-15: the roll for who goes first, and the monster's attack when it won. */
  events: BattleEvent[];
  stats: PlayerStats;
  /** SKILL-2: when the monster went first and hit you in armor. */
  skill?: SkillGain;
  characterLevel?: CharacterLevelGain;
}

/** POST /api/v1/me/mining/bosses/fights, docs/design/mine-bosses.md. */
export interface BossFightRequest {
  boss: import("./bosses").BossId;
}
export type BossFightResponse = DelveFightResponse;

export interface BattleResponse {
  battle: Battle | null;
}

export interface BattleTurnRequest {
  battleId: string;
  turn: number;
  /** Made by the app for each new turn; a repeat gets the first answer again. */
  requestId: string;
  action: "attack" | "item" | "run";
  /** With "item": the food to eat. */
  itemId?: import("./items").ItemId;
}

export interface BattleTurnResponse extends ToolsAfter {
  battle: Battle;
  /** DELVE-2, BOSS-3: the stage a win just opened, when it did. */
  opened?: number;
  /** BOSS-3: the mine's stage, when a win over a boss opened it. */
  stage?: StageGain;
  events: BattleEvent[];
  stats: PlayerStats;
  /** The backpack, after a win or a meal. */
  items?: import("./items").InventoryItem[];
  /** docs/design/skills.md: the skill this earned XP in, after it. */
  skill?: SkillGain;
  /** docs/design/player.md: the character level after this. */
  characterLevel?: CharacterLevelGain;
}

// Foraging, docs/design/gathering.md.

export interface ForageRequest {
  woodlandId: import("./woodlands").WoodlandId;
  /** STAGE-7: a stage reached; left out, the furthest one. */
  stage?: StageAt;
}

export interface ForageResponse extends ToolsAfter {
  /** The d100 roll, 1 to 100 (not shown on screen). */
  roll: number;
  /** Kept for old pages (GATHER-7): always null. */
  d10: number | null;
  /** The main item found (Stone or Oak Wood), or null. Old pages read only this. */
  find: import("./items").InventoryItem | null;
  /** GATHER-5: everything the find brought, the main item first; empty on a miss. Optional for older servers. */
  finds?: import("./items").InventoryItem[];
  stats: PlayerStats;
  /** docs/design/combat.md: a battle that started instead of a find. Nothing starts one until there are bosses (COMBAT-1). */
  battle?: Battle;
  /** docs/design/skills.md: the skill this earned XP in, after it. */
  skill?: SkillGain;
  /** docs/design/player.md: the character level after this. */
  characterLevel?: CharacterLevelGain;
  /** docs/design/stages.md: on a find, the stage after it. */
  stage?: StageGain;
}

// Farming, docs/design/farming.md.

export interface FieldSlot {
  /** 1 to 10. */
  slot: number;
  /** What grows there, or null for empty soil. */
  crop: import("./crops").CropId | null;
  /** Watered days so far, up to balance.farming.daysToSprout: older pages count to 10 and stop offering water there (BE-7). */
  wateredDays: number;
  wateredToday: boolean;
  /** Always false: only older pages have something to harvest (FARM-8, BE-7). */
  ripe: boolean;
  /** FARM-7: these are left out on empty soil. */
  sprouted?: boolean;
  /** FARM-8: watering it today rolls for its fruit. */
  mayBear?: boolean;
  /** It gave a fruit today. */
  fruited?: boolean;
}

export interface FieldResponse {
  slots: FieldSlot[];
  /** docs/design/farming.md: which plot these slots are (1 is the house's). */
  plot?: number;
}

/** docs/design/farming.md: field actions may name a plot; 1 if left out. */
export interface FieldActionRequest {
  slot?: number;
  plot?: number;
}

/** One plot's counts, for the Plots menu and the Crossroads (docs/design/farming.md). */
export interface PlotSummary {
  plot: number;
  ripe: number;
  /** Planted, not watered today. */
  thirsty: number;
  /** Planted. */
  growing: number;
  empty: number;
}

/** GET /api/v1/me/plots. */
export interface PlotsResponse {
  plots: PlotSummary[];
  /** Peachies for the next plot. */
  nextPrice: number;
}

/** POST /api/v1/me/plots: buy the next plot, named so a repeated tap can't buy two. */
export interface PlotPurchaseRequest {
  plot: number;
}
export interface PlotPurchaseResponse extends PlotsResponse {
  items: import("./items").InventoryItem[];
}

export interface PlantingResponse extends FieldResponse, ToolsAfter {
  /** FARM-5: planting costs energy. */
  stats: PlayerStats;
  items: import("./items").InventoryItem[];
}

export interface WateringResponse extends FieldResponse, ToolsAfter {
  stats: PlayerStats;
  /** How many slots this watering watered. */
  watered: number;
  /** FARM-8: what they bore, by crop, already in the Bag. */
  fruit: import("./items").InventoryItem[];
  items: import("./items").InventoryItem[];
  /** docs/design/skills.md: the skill this earned XP in, after it. */
  skill?: SkillGain;
  /** docs/design/player.md: the character level after this. */
  characterLevel?: CharacterLevelGain;
}

/** docs/design/farming.md FARM-10: one action on every plot. "harvest" is only from older pages, and is always refused (FARM-8). */
export type FieldAllAction = "plant" | "water" | "harvest";
export interface FieldAllRequest {
  action: FieldAllAction;
  /** FARM-5: what to plant; the season's own crop when left out. */
  crop?: import("./crops").CropId;
}
export interface FieldAllResponse extends ToolsAfter {
  /** Every plot after it: its counts and its slots. */
  plots: (PlotSummary & { slots: FieldSlot[] })[];
  items: import("./items").InventoryItem[];
  stats: PlayerStats;
  /** How many slots it planted or watered. */
  slots: number;
  /** FARM-8: how many fruits the watered plants bore, and which. */
  crops: number;
  fruit: import("./items").InventoryItem[];
  /** docs/design/skills.md: the skill this earned XP in, after it (watering). */
  skill?: SkillGain;
  /** docs/design/player.md: the character level after this (watering). */
  characterLevel?: CharacterLevelGain;
}

// Sleep, docs/design/time.md.

export interface SleepResponse {
  /** Energy and health after sleeping: both full. */
  stats: PlayerStats;
  /** The new date, one day later. */
  date: GameDate;
  /** FARM-9: the season whose plants just died, when the player had any. */
  plantsDone?: Month;
}

// Calendar, docs/design/time.md.

export type Month = "sprong" | "soomer" | "fumble" | "winturr";

export interface GameDate {
  /** Days since the player started; 0 is Sprong 01, Year 01. */
  dayCount: number;
  year: number;
  month: Month;
  /** 1 to 30. */
  day: number;
}

export interface CharacterResponse {
  character: Character | null;
}

export interface NameSuggestionResponse {
  userName: string;
}


// Farm setup, docs/design/player.md.

export interface FarmProfile {
  name: string;
  iconId: string;
}

export interface FarmResponse {
  farm: FarmProfile | null;
}

export interface FarmNameResponse {
  name: string;
}

// Inventory, docs/design/items.md.

export interface InventoryResponse {
  items: import("./items").InventoryItem[];
  /** docs/design/skills.md: each tool in the Bag, its uses left and whether it's in use. */
  tools?: import("./tools").OwnedTool[];
}

/** What every answer that can change the player's tools carries (docs/design/skills.md). */
export interface ToolsAfter {
  tools?: import("./tools").OwnedTool[];
  /** SKILL-12: the tool this broke, if it did. */
  broke?: import("./items").ItemId;
  /** COMBAT-16: a second one, when a turn broke both the Sword and the armor. */
  brokeToo?: import("./items").ItemId;
}

/** POST /api/v1/me/tools/picks: put this tool in use. A new one has no id of its own. */
export interface ToolPickRequest {
  itemId: import("./items").ItemId;
  toolId: string | null;
}

// API rules, docs/tech/backend.md BE-4: one error shape. `code` is stable; `message` is
// for people and may change.

export type ErrorCode =
  | "not_found"
  | "bad_request"
  | "not_signed_in"
  | "invalid_name"
  | "invalid_icon"
  | "invalid_avatar"
  | "not_owned"
  | "being_worn"
  | "name_taken"
  | "already_exists"
  | "passkey_rejected"
  | "challenge_expired"
  | "no_free_name"
  | "client_outdated"
  | "rate_limited"
  | "no_fishing_pole"
  | "too_tired"
  | "out_of_season"
  | "stage_locked"
  | "not_for_sale"
  | "not_enough"
  | "forbidden_origin"
  | "no_pickaxe"
  | "no_axe"
  | "in_battle"
  | "stale_turn"
  | "no_usable_item"
  | "not_in_battle"
  | "no_sword"
  /** COMBAT-12. Not `too_tired`: that one opens the page's "Out of energy" pop-up, whose food and bed don't work in a battle. */
  | "too_tired_to_attack"
  | "already_have"
  | "slot_taken"
  | "no_seed"
  | "no_watering_can"
  | "already_watered"
  | "not_ripe"
  | "too_late"
  | "field_changed"
  | "not_enough_gold"
  // docs/design/animals.md.
  | "no_barn"
  | "barns_full"
  | "no_milk_pail"
  | "no_gold" // docs/design/casino.md
  | "hand_open" // docs/design/casino.md
  | "hand_over" // docs/design/casino.md
  | "game_over" // docs/design/casino.md
  | "too_many_bales" // docs/design/hay-there.md
  | "no_workbench" // docs/design/crafting.md
  | "no_kitchen" // docs/design/kitchen.md
  | "no_magic_table" // docs/design/magic.md
  | "no_aquarium" // docs/design/aquarium.md
  | "not_hungry" // docs/design/kitchen.md
  | "not_ready" // docs/design/smelters.md
  | "nothing_to_do" // docs/design/smelters.md
  | "no_bed"
  | "no_dogs" // docs/design/dogs.md
  | "already_went" // docs/design/dogs.md
  | "already_milked"
  | "already_full"
  | "no_feed"
  // docs/design/admin.md.
  | "forbidden"
  // docs/design/animals.md.
  | "no_coop"
  | "coops_full"
  | "already_gathered"
  // docs/design/guilds.md.
  | "no_guild"
  | "already_member"
  | "guild_full"
  | "not_master"
  // docs/design/account.md.
  | "farmers_full"
  // docs/design/rooms.md.
  | "already_in_room"
  | "no_room"
  | "room_full"
  | "room_shut"
  | "version_mismatch"
  | "not_host"
  // docs/design/skills.md and guilds.md.
  | "no_tool_picked"
  | "no_wooden_tools";

export interface ApiErrorBody {
  error: {
    code: ErrorCode;
    message: string;
    /** Only with `name_taken`: a fresh unused name, or null. */
    suggestion?: string | null;
  };
}

/** The header the page sends with every request (rule 6). */
export const BUILD_HEADER = "X-Peachy-Build";

/** A real-world month, 1 (January) to 12 (December), by the server's clock in UTC. docs/design/time.md. */
export type RealMonth = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;

/** This month's blessing (docs/design/time.md), or null in a month without one. */
export interface Blessing {
  month: RealMonth;
  /** "Blessing of March". */
  name: string;
  /** What it does, in plain words. */
  text: string;
}

/** GET /api/v1/blessing. */
export interface BlessingResponse {
  blessing: Blessing | null;
  /** The real month now, so a month without a blessing can still be named. */
  month: RealMonth;
}

// The Community Center and Mailbox, docs/design/community.md.

/** This week's town goal. */
export interface CommunityWeek {
  /** Monday 00:00 UTC, ms. */
  startsAt: number;
  /** The next Monday 00:00 UTC, ms: the week ends just before. */
  endsAt: number;
  itemId: "oak-wood" | "stone" | "trout";
  goal: number;
  /** Everyone's gifts this week; can go over the goal. */
  total: number;
  reached: boolean;
  /** The loop, which is the medal tier. */
  tier: number;
  /** True when last week's goal was missed and the loop started over. */
  afterMiss: boolean;
}

export interface CommunityGiver extends Looks {
  place: number;
  userName: string;
  iconId: string;
  given: number;
}

/** GET /api/v1/me/community, and the answer to a gift. */
export interface CommunityResponse {
  week: CommunityWeek;
  /** The top 3 (or fewer). */
  leaders: CommunityGiver[];
  /** Your place and amount; place is null until you give. */
  you: { place: number | null; given: number };
}

/** POST /api/v1/me/community/gifts. */
export interface CommunityGiftRequest {
  quantity: number;
}
export interface CommunityGiftResponse extends CommunityResponse {
  items: import("./items").InventoryItem[];
}

/** A medal letter from Bonnie Fyde. */
export interface Letter {
  id: string;
  /** 1, 2 or 3. */
  place: number;
  tier: number;
  /** The medal attached. */
  itemId: import("./items").MedalId;
  quantity: number;
  weekStart: number;
}

/** GUILD-10: a gift from a guildmate, waiting in the Mailbox. */
export interface Gift {
  id: string;
  /** The sender's name when they sent it. */
  from: string;
  itemId: import("./items").BagItemId;
  quantity: number;
  /** Tools and armor: what each has left, and its enchantment. */
  usesLeft?: number;
  rune?: import("./magic").RuneId;
}

/** GET /api/v1/me/mail. */
export interface MailResponse {
  letters: Letter[];
  /** Apart from the letters: older pages take every letter for a medal (BE-7). */
  gifts: Gift[];
}

/** POST /api/v1/me/mail/gifts: take what's in one (it then goes). */
export interface GiftTakeRequest {
  giftId: string;
}
export interface GiftTakeResponse extends MailResponse, ToolsAfter, NewFish {
  items: import("./items").InventoryItem[];
}

/** POST /api/v1/me/guilds/gifts, GUILD-10; tools are named as they are for the chest. */
export interface GiftSendRequest {
  guildId: string;
  memberId: string;
  itemId: string;
  quantity: number;
  usesLeft?: number;
  rune?: string | null;
}
export interface GiftSendResponse extends ToolsAfter {
  items: import("./items").InventoryItem[];
}

/** POST /api/v1/me/mail/takes: take a letter's medal (the letter then goes). */
export interface MailTakeRequest {
  letterId: string;
}
export interface MailTakeResponse {
  letters: Letter[];
  items: import("./items").InventoryItem[];
}

// Barns, docs/design/animals.md.

/** A cow in a stall (docs/design/animals.md). */
export interface Cow {
  id: string;
  name: string;
  /** Fed last night (slept by a full trough), so milking today can give milk. */
  fed: boolean;
  milkedToday: boolean;
}

/** One barn (docs/design/animals.md): 4 stalls and a trough. */
export interface BarnView {
  barn: number;
  /** Always 4 stalls; null is an empty stall, else the cow in it (docs/design/animals.md). */
  stalls: (Cow | null)[];
  /** Feed in the trough: 1 when full (docs/design/animals.md), 0 when empty. */
  trough: number;
}

/** GET /api/v1/me/barns. */
export interface BarnsResponse {
  barns: BarnView[];
  /** What the next barn costs. */
  nextCost: { "oak-wood": number; stone: number; gold: number };
}

/** POST /api/v1/me/barns: build the next barn, named so a repeated tap can't build two. */
export interface BarnBuildRequest {
  barn: number;
}
export interface BarnBuildResponse extends BarnsResponse {
  items: import("./items").InventoryItem[];
}

// Livestock, docs/design/animals.md. Every answer carries the barns as they are now.

/** POST /api/v1/me/cows: buy a cow from Daisy (250 Peachies); it goes in the first open stall. */
export interface CowPurchaseResponse extends BarnsResponse {
  items: import("./items").InventoryItem[];
  /** The new cow. */
  cow: Cow & { barn: number; stall: number };
}

/** POST /api/v1/me/cows/names. */
export interface CowNameRequest {
  cowId: string;
  name: string;
}

/** POST /api/v1/me/cows/moves: to the first open stall of another barn. */
export interface CowMoveRequest {
  cowId: string;
  barn: number;
}

/** POST /api/v1/me/cows/milkings: one cow, or Milk all in a barn. */
export interface MilkingRequest {
  cowId?: string;
  barn?: number;
}
export interface MilkingResponse extends BarnsResponse {
  stats: PlayerStats;
  items: import("./items").InventoryItem[];
  /** Each cow milked this time, and whether it gave milk. */
  milked: { cowId: string; milk: boolean }[];
  /** docs/design/skills.md: Ranching after this (1 XP per animal). */
  skill?: SkillGain;
  /** docs/design/player.md: the character level after this. */
  characterLevel?: CharacterLevelGain;
}

/** POST /api/v1/me/barns/troughs: fill a barn's trough (feed and energy). */
export interface TroughFillRequest {
  barn: number;
}
export interface TroughFillResponse extends BarnsResponse {
  stats: PlayerStats;
  items: import("./items").InventoryItem[];
}

// The admin panel, docs/design/admin.md. Game data only: no sign-in details.

export interface AdminPlayer extends Looks {
  /** The player's farm id, which the admin calls use to name a player. */
  id: string;
  userName: string | null;
  iconId: string | null;
  farmName: string | null;
  farmIconId: string | null;
  joinedAt: number;
  /** The last time they used the game (their newest session's activity), or null. */
  lastPlayedAt: number | null;
  stats: { dayCount: number; energy: number; health: number; plots: number; barns: number; coops: number } | null;
  /** docs/design/player.md: the character level, or null with no character yet. */
  level?: number | null;
}

/** GET /api/v1/admin/players. */
export interface AdminPlayersResponse {
  players: AdminPlayer[];
}

/** GET /api/v1/admin/players/:id, and the answer to a change. */
export interface AdminPlayerResponse {
  player: AdminPlayer;
  items: import("./items").InventoryItem[];
  /** docs/design/admin.md: everything else about the player, read-only; null without a character. */
  details?: AdminPlayerDetails | null;
}

/** docs/design/admin.md: a player as their own game sees them, for the admin panel. */
export interface AdminPlayerDetails {
  level: number;
  levelProgress: { sum: number; next: number };
  skills: SkillView[];
  /** Every plot and its 10 slots (docs/design/farming.md). */
  plots: { plot: number; slots: FieldSlot[] }[];
  barns: BarnView[];
  coops: CoopView[];
  kennels: KennelView[];
  /** Every spot, for pages loaded before kennels (BE-7). */
  dogs: DogsResponse["beds"];
  /** A battle in progress (docs/design/combat.md), or null. */
  battle: Battle | null;
  /** An open Blackjack hand (docs/design/casino.md), or null; the dealer's second card stays hidden. */
  blackjack: BlackjackHand | null;
  /** Letters waiting in the Mailbox (docs/design/community.md). */
  letters: number;
}

/** POST /api/v1/admin/players/:id/items: add (positive) or remove (negative) an item. */
export interface AdminItemChange {
  itemId: string;
  change: number;
}

export interface AdminLogEntry {
  id: string;
  adminName: string;
  playerName: string;
  itemId: string;
  /** What actually changed: a removal of more than they had shows what was there. */
  change: number;
  at: number;
}

/** GET /api/v1/admin/log: the newest 100. */
export interface AdminLogResponse {
  entries: AdminLogEntry[];
}

// Chicken coops, docs/design/animals.md: the barn pattern (specs 045 and 048) again.

export interface Chicken {
  id: string;
  name: string;
  /** Fed last night (slept by a full trough), so gathering today can give an egg. */
  fed: boolean;
  gatheredToday: boolean;
}

export interface CoopView {
  coop: number;
  /** Always 4 nest boxes; null is an empty one. */
  nests: (Chicken | null)[];
  /** 1 when the trough is full, 0 when empty. */
  trough: number;
}

/** GET /api/v1/me/coops. */
export interface CoopsResponse {
  coops: CoopView[];
  /** What Walter charges for the next coop. */
  nextCost: { "oak-wood": number; stone: number; gold: number };
}

/** POST /api/v1/me/coops: build the next coop (`{ coop }`). */
export interface CoopBuildResponse extends CoopsResponse {
  items: import("./items").InventoryItem[];
}

/** POST /api/v1/me/coops/troughs: fill a coop's trough (`{ coop }`). */
export interface CoopTroughFillResponse extends CoopsResponse {
  stats: PlayerStats;
  items: import("./items").InventoryItem[];
}

/** POST /api/v1/me/chickens: buy a chicken from Daisy (100 Peachies) into the first open nest. */
export interface ChickenPurchaseResponse extends CoopsResponse {
  items: import("./items").InventoryItem[];
  chicken: Chicken & { coop: number; nest: number };
}

/** POST /api/v1/me/chickens/names (`{ chickenId, name }`) and /moves (`{ chickenId, coop }`) answer CoopsResponse. */

/** POST /api/v1/me/chickens/gatherings: one chicken (`{ chickenId }`) or Gather all (`{ coop }`). */
export interface GatheringResponse extends CoopsResponse {
  stats: PlayerStats;
  items: import("./items").InventoryItem[];
  gathered: { chickenId: string; egg: boolean }[];
  /** docs/design/skills.md: Ranching after this (1 XP per animal). */
  skill?: SkillGain;
  /** docs/design/player.md: the character level after this. */
  characterLevel?: CharacterLevelGain;
}

// Skills, docs/design/skills.md.

export const SKILL_IDS = ["fishing", "mining", "foraging", "farming", "ranching", "combat"] as const;
export type SkillId = (typeof SKILL_IDS)[number];

export interface SkillView {
  skill: SkillId;
  level: number;
  /** XP into this level. */
  xp: number;
  /** XP this level takes (level × 10). */
  xpToNext: number;
  /** Success chance in percent: 59 + level, at most 100 (blessings not included). */
  chance: number;
}

export interface SkillGain extends SkillView {
  /** True when this action took the skill up a level. */
  leveledUp: boolean;
}

/** GET /api/v1/me/skills. */
export interface SkillsResponse {
  skills: SkillView[];
  /** The real month now, so a page can show what its blessing adds (ACT-2). Optional for older servers. */
  month?: RealMonth;
}

// Gathering stages, docs/design/stages.md.

/** The three gathering skills. Fishing has no stages (FISH-1), but the API still says one, for old pages (BE-7). */
export type StageSkill = "fishing" | "mining" | "foraging";
/** GATHER-5: those with stages and resource dice. */
export type DiceSkill = Exclude<StageSkill, "fishing">;

/** Which stage, as the API says it: stage 23 is world 3, stage 3 (STAGE-9, shared/stages.ts). */
export interface StageAt {
  world: number;
  stage: number;
}

export interface StageView extends StageAt {
  skill: StageSkill;
  /** Catches so far in this stage, and how many clear it. */
  catches: number;
  needed: number;
  /** STAGE-10: a boss's stage: only the fight, which opens the next. */
  bossWaiting?: true;
}

/** A stage after a catch. */
export interface StageGain extends StageView {
  /** True when this catch cleared a stage; the view is the new one. */
  movedUp: boolean;
}

/** GET /api/v1/me/stages. */
export interface StagesResponse {
  stages: StageView[];
}

// Character level, docs/design/player.md.

export interface CharacterLevelGain {
  level: number;
  /** True when this action took the character up a level. */
  leveledUp: boolean;
}

// Lola Stakes's casino, docs/design/casino.md.

export type SlotSymbol = "strawberry" | "peach" | "pumpkin" | "trout" | "egg";
export type CardRank = "A" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9" | "10" | "J" | "Q" | "K";
export type CardSuit = "hearts" | "diamonds" | "clubs" | "spades";

export interface Card {
  rank: CardRank;
  suit: CardSuit;
}

/** POST /api/v1/me/casino/spins. */
export interface SpinResponse {
  reels: [SlotSymbol, SlotSymbol, SlotSymbol];
  win: boolean;
  /** 3 on a win, else 0. */
  goldWon: number;
  items: import("./items").InventoryItem[];
  stats: PlayerStats;
}

export interface BlackjackHand {
  id: string;
  turn: number;
  status: "active" | "won" | "lost" | "bust";
  player: Card[];
  /** The dealer's second card is null while the hand is open. */
  dealer: (Card | null)[];
  playerTotal: number;
  /** While open, the first card's value only. */
  dealerTotal: number;
  /** 3 after a win, else 0. */
  goldWon: number;
}

/** GET /api/v1/me/casino/blackjack. */
export interface BlackjackResponse {
  hand: BlackjackHand | null;
}

/** POST /api/v1/me/casino/blackjack (deal) and /moves. */
export interface BlackjackPlayResponse {
  hand: BlackjackHand;
  items: import("./items").InventoryItem[];
  /** After a deal: energy and health. */
  stats?: PlayerStats;
}

/** POST /api/v1/me/casino/blackjack/moves. */
export interface BlackjackMoveRequest {
  handId: string;
  turn: number;
  action: "hit" | "stand";
}

/** POST /api/v1/me/casino/solitaire: a new game, paid for. The phone deals the cards. */
export interface SolitaireStartResponse {
  gameId: string;
  stats: PlayerStats;
}

/** POST /api/v1/me/solitaire/wins (docs/ux/solitaire.md SOLI-17), and /me/casino/solitaire/wins for older pages. */
export interface SolitaireWinRequest {
  gameId: string;
}

export interface SolitaireWinResponse {
  goldWon: number;
  items: import("./items").InventoryItem[];
}

/** POST /api/v1/me/casino/hay-there: a new run, paid for (docs/design/hay-there.md). */
export interface HayStartResponse {
  runId: string;
  stats: PlayerStats;
}

/** POST /api/v1/me/casino/hay-there/landings: a run that won Peachies. */
export interface HayLandingRequest {
  runId: string;
  bales: number;
}

export interface HayLandingResponse {
  goldWon: number;
  items: import("./items").InventoryItem[];
}

// Mini games, docs/design/mini-games.md.

/** POST /api/v1/me/mini-games: a round, paid for and rolled (MINI-3). */
export interface MiniStartRequest {
  skill: StageSkill;
  /** As a go's (STAGE-7). Fishing has none. */
  stage?: StageAt;
}

/** One thing a round can bring, by which of its goes found it. A fish is only a bite until it's landed (MINI-8). */
export interface MiniFind {
  go: number;
  itemId?: import("./items").InventoryItem["itemId"];
}

export interface MiniStartResponse extends ToolsAfter {
  roundId: string;
  /** How many goes it is (MINI-2). */
  goes: number;
  finds: MiniFind[];
  stats: PlayerStats;
  skill?: SkillGain;
  characterLevel?: CharacterLevelGain;
}

/** POST /api/v1/me/mini-games/finishes: which of the round's finds were earned, by their places in `finds` (MINI-5). */
export interface MiniFinishRequest {
  roundId: string;
  kept: number[];
}

export interface MiniCatch {
  itemId: import("./fish").FishId;
  rarity: import("./fish").Rarity;
  /** FISH-10: the first of this fish they've ever had. */
  first?: true;
}

export interface MiniFinishResponse {
  finds: import("./items").InventoryItem[];
  /** The fish landed, in order. Only for fishing. */
  caught?: MiniCatch[];
  /** docs/design/stages.md: after a find on the furthest stage. */
  stage?: StageGain;
}

// Cavaliers, docs/design/dogs.md.

export type DogCoat = "blenheim" | "black-tan";

export interface Dog {
  id: string;
  name: string;
  coat: DogCoat;
  /** True once it has been on today's adventure. */
  wentToday: boolean;
  /** DOG-10: fed for today; an unfed dog never finds anything. */
  fed: boolean;
  /** DOG-9: its kennel's trough, 1 when full. */
  trough: 0 | 1;
}

/** One kennel, docs/design/dogs.md: its spots and its one trough (1 when full). */
export interface KennelView {
  kennel: number;
  dogs: (Dog | null)[];
  trough: 0 | 1;
}

/** GET /api/v1/me/dogs, and the base of every dog answer. */
export interface DogsResponse {
  kennels: KennelView[];
  /** Every spot in every kennel, in order: for pages loaded before kennels (BE-7). */
  beds: { bed: number; dog: Dog | null }[];
  /** What the next kennel costs at Walter's. */
  nextCost: { "oak-wood": number; stone: number; gold: number };
}

/** POST /api/v1/me/dogs/troughs (`{ kennel }`, or `{ dogId }` from older pages): fills that kennel's trough. */
export interface DogTroughFillResponse extends DogsResponse {
  stats: PlayerStats;
  items: import("./items").InventoryItem[];
}

/** POST /api/v1/me/dogs/kennels (`{ kennel }`), and /beds (`{ bed }`) from older pages. */
export interface KennelBuildResponse extends DogsResponse {
  items: import("./items").InventoryItem[];
}

/** POST /api/v1/me/dogs (`{ coat }`): a Cavalier from Daisy into the first open spot. */
export interface DogPurchaseResponse extends DogsResponse {
  items: import("./items").InventoryItem[];
  dog: Dog & { bed: number; kennel: number };
}

/** POST /api/v1/me/dogs/adventures (`{ dogId }` or `{ all: true }`). */
export interface AdventureResponse extends DogsResponse, NewFish {
  stats: PlayerStats;
  items: import("./items").InventoryItem[];
  adventures: { dogId: string; found: import("./items").InventoryItem | null }[];
  skill?: SkillGain;
  characterLevel?: CharacterLevelGain;
}

// Guilds, docs/design/guilds.md.

/** One of the player's guilds, in their list. */
export interface GuildSummary {
  id: string;
  name: string;
  members: number;
  /** Whether you are its guild master. */
  master: boolean;
}

/** GET /api/v1/me/guilds, oldest membership first. */
export interface GuildsResponse {
  guilds: GuildSummary[];
  createPrice: number;
}

export interface GuildMember extends Looks {
  /** The membership's id: names this member to other members, and is not their farm. */
  id: string;
  userName: string;
  iconId: string;
  level: number;
  master: boolean;
  you: boolean;
}

/** One guild as a member sees it. */
export interface GuildView {
  id: string;
  name: string;
  master: boolean;
  /** Longest member first. */
  members: GuildMember[];
  chest: import("./items").InventoryItem[];
  /** GUILD-9: the chest's tools one by one, with their uses left. */
  chestTools?: import("./tools").OwnedTool[];
  /** "ABCD-EFGH", for the guild master only. */
  code?: string;
}

/** POST /me/guilds, /me/guilds/chest: the guild and the player's Bag after. */
export interface GuildAndBagResponse extends ToolsAfter, NewFish {
  guild: GuildView;
  items: import("./items").InventoryItem[];
}

/** GET /me/guilds/profile: another member, everything the user chose to share (GUILD-8). */
export interface GuildProfile extends Looks {
  /** Your own: nobody to send a gift to. */
  you: boolean;
  userName: string;
  iconId: string;
  level: number;
  skills: SkillView[];
  farm: { name: string; iconId: string } | null;
  dayCount: number;
  plots: number;
  barns: number;
  cows: number;
  coops: number;
  chickens: number;
  dogs: number;
  items: import("./items").InventoryItem[];
}

// The News Board's jobs and the town's hearts, docs/design/news-board.md.

export interface TownJob {
  id: string;
  person: import("./townspeople").Townsperson;
  itemId: "oak-wood" | "trout" | "stone";
  quantity: number;
  /** Peachies for finishing it. */
  pay: number;
  /** Game days left, today included. */
  daysLeft: number;
}

/** GET /api/v1/me/jobs: the board (filled on the first call of a game day) and everyone's hearts, in the town's order. */
export interface JobsResponse {
  jobs: TownJob[];
  /** In quarters: 2.25 is two and a quarter (NEWS-6). */
  hearts: { person: import("./townspeople").Townsperson; hearts: number }[];
}

/** POST /api/v1/me/jobs/deliveries. */
export interface JobDeliveryRequest {
  jobId: string;
}
export interface JobDoneResponse extends JobsResponse {
  goldEarned: number;
  /** NEWS-5: delivering costs energy. */
  stats: PlayerStats;
  items: import("./items").InventoryItem[];
}

// The workbench, docs/design/crafting.md, and the kitchen, docs/design/kitchen.md: the same answers.

/** What a craft or a building takes, by item. */
export type CraftCost = Partial<Record<import("./items").ItemId, number>>;

export interface RecipeView {
  /** What it makes, one of; also the recipe's name in a request. */
  itemId: import("./items").ItemId;
  needs: CraftCost;
  energy: number;
  /** COOK-2: `item` in `needs` can be any one of these instead, itself among them; the player picks. */
  swap?: { item: import("./items").ItemId; for: import("./items").ItemId[] };
}

/** GET /api/v1/me/workbench and /me/kitchen. */
export interface WorkbenchResponse {
  built: boolean;
  /** What Walter asks for one. */
  cost: CraftCost;
  recipes: RecipeView[];
}

/** POST /api/v1/me/workbench and /me/kitchen: Walter builds it. */
export interface WorkbenchBuildResponse extends WorkbenchResponse {
  items: import("./items").InventoryItem[];
}

/** POST /api/v1/me/workbench/crafts and /me/kitchen/crafts. */
export interface CraftRequest {
  itemId: import("./items").ItemId;
  /** COOK-2: which of a recipe's `swap.for` to use; left out (as by old pages), what `needs` says. */
  with?: import("./items").ItemId;
}
export interface CraftResponse extends ToolsAfter {
  itemId: import("./items").ItemId;
  stats: PlayerStats;
  items: import("./items").InventoryItem[];
}

// Eating, docs/design/kitchen.md.

/** POST /api/v1/me/inventory/meals. */
export interface MealRequest {
  itemId: import("./items").ItemId;
}
export interface MealResponse {
  itemId: import("./items").ItemId;
  /** What it really added. */
  health: number;
  energy: number;
  stats: PlayerStats;
  items: import("./items").InventoryItem[];
}

// Throwing away, docs/design/items.md.

/** POST /api/v1/me/inventory/discards. A tool goes one at a time, by its own id (null for a new one). */
export interface DiscardRequest {
  itemId: import("./items").BagItemId;
  quantity: number;
  toolId?: string | null;
}
export interface DiscardResponse extends ToolsAfter {
  itemId: import("./items").BagItemId;
  quantity: number;
  items: import("./items").InventoryItem[];
}

// Smelters, docs/design/smelters.md.

export interface SmelterView {
  smelter: number;
  /** What's in it, or null when it's empty. */
  ore: import("./smelting").OreId | null;
  /** The ore has become an ingot. */
  ready: boolean;
}
/** GET /api/v1/me/smelters. */
export interface SmeltersResponse {
  smelters: SmelterView[];
  nextCost: CraftCost;
}
/** POST /api/v1/me/smelters { smelter }: Walter builds the next one. */
export interface SmelterBuildResponse extends SmeltersResponse {
  items: import("./items").InventoryItem[];
}
/** POST /api/v1/me/smelters/loads: one smelter, or as many empty ones as can be. */
export type SmelterLoadRequest = { ore: import("./smelting").OreId } & ({ smelter: number } | { all: true });
/** POST /api/v1/me/smelters/ingots. */
export type SmelterTakeRequest = { smelter: number } | { all: true };
export interface SmelterWorkResponse extends SmeltersResponse {
  /** How many smelters this loaded or emptied. */
  count: number;
  /** What came out, by item; empty after loading. */
  got: import("./items").InventoryItem[];
  stats: PlayerStats;
  items: import("./items").InventoryItem[];
}

// The aquarium, docs/design/aquarium.md.

export interface AquariumFish {
  /** This one fish, for as long as it's in the tank. */
  id: string;
  itemId: import("./fish").FishId;
}
/** GET /api/v1/me/aquarium. */
export interface AquariumResponse {
  built: boolean;
  /** What Walter asks for one. */
  cost: CraftCost;
  /** The most fish it holds. */
  capacity: number;
  /** Longest in the tank first. */
  fish: AquariumFish[];
}
/** POST /api/v1/me/aquarium: Walter builds it. POST .../fish and .../removals { itemId }: 1 fish in, or back to the Bag. */
export interface AquariumChangeResponse extends AquariumResponse {
  items: import("./items").InventoryItem[];
}
export interface AquariumFishRequest {
  itemId: import("./fish").FishId;
}

// The bonfire, docs/design/bonfire.md.

/** GET /api/v1/me/bonfire. */
export interface BonfireResponse {
  built: boolean;
  /** What Walter asks for one. */
  cost: CraftCost;
}
/** POST /api/v1/me/bonfire: Walter builds it. */
export interface BonfireBuildResponse extends BonfireResponse {
  items: import("./items").InventoryItem[];
}

// Creameries, docs/design/creameries.md: the same as smelters.

export interface CreameryView {
  creamery: number;
  /** What it's making, or null when it's empty. */
  making: import("./creameries").DairyId | null;
  ready: boolean;
}
/** GET /api/v1/me/creameries. */
export interface CreameriesResponse {
  creameries: CreameryView[];
  nextCost: CraftCost;
}
/** POST /api/v1/me/creameries { creamery }: Walter builds the next one. */
export interface CreameryBuildResponse extends CreameriesResponse {
  items: import("./items").InventoryItem[];
}
/** POST /api/v1/me/creameries/loads: one creamery, or as many empty ones as can be. */
export type CreameryLoadRequest = { makes: import("./creameries").DairyId } & ({ creamery: number } | { all: true });
/** POST /api/v1/me/creameries/products. */
export type CreameryTakeRequest = { creamery: number } | { all: true };
export interface CreameryWorkResponse extends CreameriesResponse {
  /** How many creameries this loaded or emptied. */
  count: number;
  /** What came out, by item; empty after loading. */
  got: import("./items").InventoryItem[];
  stats: PlayerStats;
  items: import("./items").InventoryItem[];
}

// Alchemy stands, docs/design/alchemy.md: the same as smelters.

export interface StandView {
  stand: number;
  /** What it's brewing, or null when it's empty. */
  making: import("./alchemy").PotionId | null;
  ready: boolean;
}
/** GET /api/v1/me/alchemy. */
export interface AlchemyResponse {
  stands: StandView[];
  nextCost: CraftCost;
}
/** POST /api/v1/me/alchemy { stand }: the wizard sells the next one. */
export interface StandBuildResponse extends AlchemyResponse {
  items: import("./items").InventoryItem[];
}
/** POST /api/v1/me/alchemy/loads: one stand, or as many empty ones as can be. `with` is the fish (ALCH-3); a Trout when left out. */
export type StandLoadRequest = { makes: import("./alchemy").PotionId; with?: import("./items").ItemId } & ({ stand: number } | { all: true });
/** POST /api/v1/me/alchemy/potions. */
export type StandTakeRequest = { stand: number } | { all: true };
export interface StandWorkResponse extends AlchemyResponse {
  /** How many stands this loaded or emptied. */
  count: number;
  /** What came out, by item; empty after loading. */
  got: import("./items").InventoryItem[];
  stats: PlayerStats;
  items: import("./items").InventoryItem[];
}

// The magic table, docs/design/magic.md: GET, POST and /crafts at /api/v1/me/magic-table answer as the workbench's do.

/** POST /api/v1/me/magic-table/enchantments: this rune on this tool; `toolId` is null for a new one (OwnedTool.id). */
export interface EnchantRequest {
  rune: import("./magic").RuneId;
  itemId: import("./items").ItemId;
  toolId: string | null;
}
export interface EnchantResponse extends ToolsAfter {
  itemId: import("./items").ItemId;
  rune: import("./magic").RuneId;
  stats: PlayerStats;
  items: import("./items").InventoryItem[];
}

// Rooms, docs/design/rooms.md: only how players' phones find each other. The rest goes between the phones.

/** Which version of the game a phone runs (BuildInfo). */
export interface RoomBuild {
  commit: string;
  time: string | null;
}
/** Somebody in a room, named by their seat, never their farm (BE-26). */
export interface RoomPerson extends Looks {
  seat: string;
  userName: string;
}
export interface RoomView {
  code: string;
  /** Your own seat. */
  seat: string;
  host: RoomPerson;
}
/** POST and PUT /api/v1/me/room, POST /joins, PUT /offer. */
export interface RoomResponse {
  room: RoomView;
}
/** POST /api/v1/me/room/joins. `offer`: how the friend's phone can be reached (WebRTC). */
export interface RoomJoinRequest {
  code: string;
  offer: string;
  build: RoomBuild;
}
/** GET /api/v1/me/room/seats: for the host. Every friend's seat, and those waiting for an answer. */
export interface RoomSeatsResponse {
  seats: string[];
  waiting: (RoomPerson & { offer: string })[];
}
/** GET /api/v1/me/room/answer: null until the host's phone has answered. */
export interface RoomAnswerResponse {
  answer: string | null;
}
