import type { Avatar } from "@shared/avatar";
import type { FishId } from "@shared/fish";
import type {
  MiniFinishRequest,
  MiniFinishResponse,
  MiniStartRequest,
  MiniStartResponse, FishResponse, NewFish } from "@shared/types";
import { nowHad, showFirst } from "./fisheDex";
import type { CropId } from "@shared/crops";
import type {
  AvatarResponse,
  Character,
  CharacterResponse,
  FarmNameResponse,
  FarmProfile,
  FarmResponse,
  HealthResponse,
  JobDoneResponse,
  JobsResponse,
  InventoryResponse,
  NameSuggestionResponse,
  ApiErrorBody,
  CastRequest,
  CastResponse,
  SleepResponse,
  MerchantResponse,
  PurchaseRequest,
  PurchaseResponse,
  SaleRequest,
  SwingRequest,
  SwingResponse,
  FieldAllAction,
  GiftSendResponse,
  GiftTakeResponse,
  FieldAllResponse,
  FieldResponse,
  PlantingResponse,
  WateringResponse,
  AlchemyResponse, EnchantRequest, EnchantResponse, StandBuildResponse, StandLoadRequest, StandTakeRequest, StandWorkResponse,
  AquariumChangeResponse, AquariumFishRequest, AquariumResponse, BonfireBuildResponse, BonfireResponse, SaleResponse, ForageRequest, ForageResponse, DelvingResponse, DelveFightRequest, DelveFightResponse, BossFightRequest, BossFightResponse, Battle, BattleResponse, BattleTurnRequest, BattleTurnResponse, BlessingResponse, CommunityResponse, CommunityGiftResponse, MailResponse, MailTakeResponse, PlotsResponse, PlotPurchaseResponse, BarnsResponse, BarnBuildResponse, CowPurchaseResponse, MilkingResponse, TroughFillResponse, SignedInResponse, AdminPlayersResponse, AdminPlayerResponse, AdminLogResponse, CoopsResponse, CoopBuildResponse, CoopTroughFillResponse, ChickenPurchaseResponse, GatheringResponse, SkillGain, SkillView, SkillsResponse, CharacterLevelGain, SolitaireWinResponse, SpinResponse, HayStartResponse, HayLandingRequest, HayLandingResponse, BlackjackHand, BlackjackResponse, BlackjackPlayResponse, BlackjackMoveRequest, DogsResponse, KennelBuildResponse, DogTroughFillResponse, DogPurchaseResponse, DogCoat, AdventureResponse, StageAt, StageGain, StagesResponse, ToolsAfter, ToolPickRequest, StageView, FarmerDeletedResponse, FarmersResponse, GuildAndBagResponse, GuildProfile, GuildsResponse, GuildView, WorkbenchResponse, WorkbenchBuildResponse, CraftRequest, CraftResponse, MealResponse, DiscardResponse, SmeltersResponse, SmelterBuildResponse, SmelterLoadRequest, SmelterTakeRequest, SmelterWorkResponse, CreameriesResponse, CreameryBuildResponse, CreameryLoadRequest, CreameryTakeRequest, CreameryWorkResponse } from "@shared/types";
import type { BossId } from "@shared/bosses";
import { BUILD_HEADER } from "@shared/types";
import { outOfEnergy } from "./energy";
import type { Merchant } from "./merchants";
import { setMyTools } from "./myTools";
import { isOn } from "./switches";
import { TOOL_DONE_EVENT, TOOL_USE_EVENT, reactionTo, toolFor } from "./toolUse";
import type { InventoryItem } from "@shared/items";
import { BUILD_INFO, type BuildInfo } from "@shared/build-info";
import { startAuthentication, startRegistration } from "@simplewebauthn/browser";

// Every call to the server goes through apiFetch (docs/tech/frontend.md FE-15): the /api/v1
// prefix, the page's build stamp in a header (rule 6), and "app too old" handling.

export const API_BASE = "/api/v1";

/** Fired on window when the server answers 426: the page is too old and must reload. */
export const OUTDATED_EVENT = "peachy:outdated";

export class ClientOutdatedError extends Error {
  constructor() {
    super("This copy of the game is too old");
    this.name = "ClientOutdatedError";
  }
}

/** Fired on window when the server answers 429: too many requests (docs/tech/frontend.md FE-17). */
export const RATE_LIMITED_EVENT = "peachy:rate-limited";

/** OFF-4: thrown in place of every call while the player has Offline mode on. */
export class OfflineModeError extends Error {
  constructor() {
    super("Offline mode is on");
    this.name = "OfflineModeError";
  }
}

export class RateLimitedError extends Error {
  constructor() {
    super("Too many requests");
    this.name = "RateLimitedError";
  }
}

/** Fired on window with a SkillGain when an action's answer carries one (docs/design/skills.md). */
export const SKILL_EVENT = "peachy:skill";
/** Fired on window with the new level when an action took the character up a level (docs/design/player.md). */
export const CHARACTER_LEVEL_EVENT = "peachy:character-level";

/** Fired on window with a StageGain when a gather finds something (docs/design/stages.md). */
export const STAGE_EVENT = "peachy:stage";

/** Fired on window with the item id of a tool an action broke (docs/design/skills.md SKILL-12). */
export const TOOL_BROKE_EVENT = "peachy:tool-broke";

export async function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  if (isOn("offline")) throw new OfflineModeError();
  const headers = new Headers(init.headers);
  headers.set(BUILD_HEADER, BUILD_INFO.commit);
  // AVATAR-14: the avatar moves as the action is sent.
  const used = init.method === "POST" ? toolFor(path, init.body) : null;
  if (used) window.dispatchEvent(new CustomEvent(TOOL_USE_EVENT, { detail: used }));
  const res = await fetch(`${API_BASE}${path}`, { ...init, headers });
  if (res.status === 426) {
    window.dispatchEvent(new Event(OUTDATED_EVENT));
    throw new ClientOutdatedError();
  }
  if (res.status === 429) {
    window.dispatchEvent(new Event(RATE_LIMITED_EVENT));
    throw new RateLimitedError();
  }
  // DS-20: the server knows better than the page how much energy is left.
  if (init.method === "POST" && res.status === 409 && typeof res.clone === "function") {
    void res
      .clone()
      .json()
      .then((body: ApiErrorBody) => body?.error?.code === "too_tired" && outOfEnergy())
      .catch(() => {});
  }
  // docs/design/skills.md: an action that earned XP says so; the game keeps its skills and shows a level-up.
  if (init.method === "POST" && res.ok && typeof res.clone === "function") {
    void res
      .clone()
      .json()
      .then((body: { skill?: SkillGain; stage?: StageGain; characterLevel?: CharacterLevelGain; first?: true; catch?: InventoryItem | null } & ToolsAfter & NewFish) => {
        const reaction = body && reactionTo(path, body as Parameters<typeof reactionTo>[1]);
        if (reaction !== undefined) window.dispatchEvent(new CustomEvent(TOOL_DONE_EVENT, { detail: reaction }));
        if (body?.tools) setMyTools(body.tools);
        // DEX-6: a cast's own shows once its card has turned over; any other is shown now.
        if (body?.first && body.catch) nowHad([body.catch.itemId as FishId]);
        if (body?.newFish) {
          nowHad(body.newFish);
          body.newFish.forEach(showFirst);
        }
        for (const broke of [body?.broke, body?.brokeToo]) if (broke) window.dispatchEvent(new CustomEvent(TOOL_BROKE_EVENT, { detail: broke }));
        if (body?.skill) window.dispatchEvent(new CustomEvent(SKILL_EVENT, { detail: body.skill }));
        if (body?.stage) window.dispatchEvent(new CustomEvent(STAGE_EVENT, { detail: body.stage }));
        if (body?.characterLevel?.leveledUp) window.dispatchEvent(new CustomEvent(CHARACTER_LEVEL_EVENT, { detail: body.characterLevel.level }));
      })
      .catch(() => {});
  }
  return res;
}

// Lola Stakes's casino, docs/design/casino.md. A refusal (no Peachies, too tired, a hand
// already open, a hand that moved on) comes back as its code for the screen to say in Lola's words.

export type CasinoRefusal = { kind: "refused"; code: string; hand?: BlackjackHand };

async function casinoAnswer<T>(res: Response, what: string): Promise<{ kind: "ok"; result: T } | CasinoRefusal> {
  if (res.status === 409) {
    const body = (await res.json()) as ApiErrorBody & { hand?: BlackjackHand };
    return { kind: "refused", code: body.error.code, hand: body.hand };
  }
  if (!res.ok) throw new Error(`${what} failed: ${res.status}`);
  return { kind: "ok", result: (await res.json()) as T };
}

export const spinSlots = async () => casinoAnswer<SpinResponse>(await post("/me/casino/spins"), "Spin");
export async function getBlackjack(): Promise<BlackjackHand | null> {
  const res = await apiFetch("/me/casino/blackjack");
  if (!res.ok) throw new Error(`Blackjack failed: ${res.status}`);
  return ((await res.json()) as BlackjackResponse).hand;
}
export const dealBlackjack = async () => casinoAnswer<BlackjackPlayResponse>(await post("/me/casino/blackjack"), "Deal");
export const moveBlackjack = async (move: BlackjackMoveRequest) => casinoAnswer<BlackjackPlayResponse>(await post("/me/casino/blackjack/moves", move), "Move");

// Hay There, docs/design/hay-there.md: one call to start, one more if it won Peachies (HAY-7).
export const startHayThere = async () => casinoAnswer<HayStartResponse>(await post("/me/casino/hay-there"), "Hay There");
export const landHayThere = async (landing: HayLandingRequest) => casinoAnswer<HayLandingResponse>(await post("/me/casino/hay-there/landings", landing), "Landing");

/** SOLI-17: a won game, paid. Throws with no connection, or when the server won't pay. */
export async function winSolitaire(gameId: string): Promise<SolitaireWinResponse> {
  const res = await post("/me/solitaire/wins", { gameId });
  if (!res.ok) throw new Error(`Solitaire win failed: ${res.status}`);
  return (await res.json()) as SolitaireWinResponse;
}

// Cavaliers, docs/design/dogs.md.

export async function getDogs(): Promise<DogsResponse> {
  const res = await apiFetch("/me/dogs");
  if (!res.ok) throw new Error(`Dogs failed: ${res.status}`);
  return (await res.json()) as DogsResponse;
}
export const buildKennel = (kennel: number) => livestock<KennelBuildResponse>("/me/dogs/kennels", { kennel }, "Building a kennel");
export const buyDog = (coat: DogCoat) => livestock<DogPurchaseResponse>("/me/dogs", { coat }, "Buying a Cavalier");
export const nameDog = (dogId: string, name: string) => livestock<DogsResponse>("/me/dogs/names", { dogId, name }, "Naming a dog");
export const fillKennelTrough = (kennel: number) => livestock<DogTroughFillResponse>("/me/dogs/troughs", { kennel }, "Filling the trough");
export const sendDog = (dogId: string) => livestock<AdventureResponse>("/me/dogs/adventures", { dogId }, "An adventure");
export const sendAllDogs = () => livestock<AdventureResponse>("/me/dogs/adventures", { all: true }, "An adventure");

/** SKILL-13: put a tool in use; the answer's tools reach every page (apiFetch). */
export async function pickTool(itemId: ToolPickRequest["itemId"], toolId: string | null): Promise<{ kind: "picked" } | { kind: "refused"; message: string }> {
  const res = await post("/me/tools/picks", { itemId, toolId } satisfies ToolPickRequest);
  if (res.status === 404) return { kind: "refused", message: ((await res.json()) as ApiErrorBody).error.message };
  if (!res.ok) throw new Error(`Picking a tool failed: ${res.status}`);
  setMyTools(((await res.json()) as ToolsAfter).tools ?? null);
  return { kind: "picked" };
}

/** docs/design/skills.md: the player's skills, and the real month (ACT-2). */
export async function getSkills(): Promise<SkillsResponse> {
  const res = await apiFetch("/me/skills");
  if (!res.ok) throw new Error(`Skills failed: ${res.status}`);
  return (await res.json()) as SkillsResponse;
}

/** docs/design/stages.md: how far mining and foraging are. */
export async function getStages(): Promise<StageView[]> {
  const res = await apiFetch("/me/stages");
  if (!res.ok) throw new Error(`Stages failed: ${res.status}`);
  return ((await res.json()) as StagesResponse).stages;
}

export async function getHealth(): Promise<HealthResponse> {
  const res = await apiFetch("/health");
  if (!res.ok) {
    throw new Error(`Health check failed: ${res.status}`);
  }
  return (await res.json()) as HealthResponse;
}

// Passkey sign-in, docs/design/account.md.

/** The server looked at the passkey and said no (bad, unknown or expired). */
export class PasskeyRejectedError extends Error {
  constructor() {
    super("Passkey rejected");
    this.name = "PasskeyRejectedError";
  }
}

/** Whether this device has a valid session. Throws when the server can't be reached. */
/** docs/design/admin.md: whether the last session check said this is an admin. */
let admin = false;
export const sessionIsAdmin = (): boolean => admin;

export async function getSession(): Promise<"signedIn" | "signedOut"> {
  const res = await apiFetch("/me");
  admin = false;
  if (res.status === 401) return "signedOut";
  if (!res.ok) throw new Error(`Session check failed: ${res.status}`);
  admin = ((await res.json().catch(() => ({}))) as Partial<SignedInResponse>).admin === true;
  return "signedIn";
}

// The admin panel, docs/design/admin.md. The server checks every call.

async function adminGet<T>(path: string): Promise<T> {
  const res = await apiFetch(`/admin${path}`);
  if (!res.ok) throw new Error(`Admin ${path} failed: ${res.status}`);
  return (await res.json()) as T;
}

export const adminPlayers = (q = "") => adminGet<AdminPlayersResponse>(`/players${q ? `?q=${encodeURIComponent(q)}` : ""}`);
export const adminPlayer = (id: string) => adminGet<AdminPlayerResponse>(`/players/${encodeURIComponent(id)}`);
export const adminLog = () => adminGet<AdminLogResponse>("/log");

/** Add (positive) or remove (negative) an item from a player's Bag. */
export async function adminChange(id: string, itemId: string, change: number): Promise<AdminPlayerResponse> {
  const res = await post(`/admin/players/${encodeURIComponent(id)}/items`, { itemId, change });
  if (!res.ok) throw new Error(`Admin change failed: ${res.status}`);
  return (await res.json()) as AdminPlayerResponse;
}

async function post(path: string, body?: unknown): Promise<Response> {
  return apiFetch(path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

async function options<T>(path: string): Promise<T> {
  const res = await post(path);
  if (!res.ok) throw new Error(`${path} failed: ${res.status}`);
  return (await res.json()) as T;
}

async function verify(path: string, answer: unknown, rejected: number): Promise<void> {
  const res = await post(path, answer);
  if (res.status === rejected) throw new PasskeyRejectedError();
  if (!res.ok) throw new Error(`${path} failed: ${res.status}`);
}

/** "Create my farm": a new farm and a new passkey on this device, then signed in. */
export async function createFarm(): Promise<void> {
  const optionsJSON = await options<Parameters<typeof startRegistration>[0]["optionsJSON"]>("/auth/register/options");
  const answer = await startRegistration({ optionsJSON });
  await verify("/auth/register/verify", answer, 400);
}

/** "Sign in": an existing Peachy Acres passkey on this device, then signed in. */
export async function signIn(): Promise<void> {
  const optionsJSON = await options<Parameters<typeof startAuthentication>[0]["optionsJSON"]>("/auth/login/options");
  const answer = await startAuthentication({ optionsJSON });
  await verify("/auth/login/verify", answer, 401);
}

// Character creation, docs/design/player.md.

/** The farm's character, or null when it has none yet. */
export async function getCharacter(): Promise<Character | null> {
  const res = await apiFetch("/me/character");
  if (!res.ok) throw new Error(`Character check failed: ${res.status}`);
  return ((await res.json()) as CharacterResponse).character;
}

/** An unused name from the server. */
export async function suggestName(): Promise<string> {
  const res = await apiFetch("/me/character/name-suggestion");
  if (!res.ok) throw new Error(`Name suggestion failed: ${res.status}`);
  return ((await res.json()) as NameSuggestionResponse).userName;
}

/**
 * docs/design/player.md: the server's words when it refuses a typed name ("That name is taken", "3 to 20
 * characters" ...), or null for any other answer.
 */
async function nameRefusal(res: Response): Promise<string | null> {
  if (res.status !== 400 && res.status !== 409) return null;
  const body = (await res.clone().json().catch(() => ({}))) as Partial<ApiErrorBody>;
  return body.error?.code === "invalid_name" || body.error?.code === "name_taken" ? body.error.message : null;
}

/** Saves the character and its avatar, or the server's words if it refuses the name. */
export async function saveCharacter(userName: string, avatar: Avatar): Promise<{ saved: true } | { refused: string }> {
  const res = await post("/me/character", { userName, avatar });
  const refused = await nameRefusal(res);
  if (refused) return { refused };
  if (!res.ok) throw new Error(`Saving the character failed: ${res.status}`);
  return { saved: true };
}

// Farm setup, docs/design/player.md.

/** The farm's name and icon, or null when it is not set up yet. */
/** Every fish they've ever had, for the Fishe-dex (docs/design/fishing.md FISH-10). */
export async function getFish(): Promise<FishResponse> {
  const res = await apiFetch("/me/fish");
  if (!res.ok) throw new Error(`Fish failed: ${res.status}`);
  return (await res.json()) as FishResponse;
}

/** A cast at a fishing spot (docs/design/gathering.md): the result, or why the server said no. */
export type CastResult =
  | { kind: "cast"; result: CastResponse }
  | { kind: "refused"; code: "no_tool_picked" | "no_fishing_pole" | "too_tired" | "out_of_season" | "stage_locked" | "in_battle"; message: string };

export async function castLine(spotId: CastRequest["spotId"]): Promise<CastResult> {
  const res = await post("/me/fishing/casts", { spotId } satisfies CastRequest);
  if (res.status === 409) {
    const { error } = (await res.json()) as ApiErrorBody;
    if (error.code === "no_tool_picked" || error.code === "no_fishing_pole" || error.code === "too_tired" || error.code === "out_of_season" || error.code === "stage_locked" || error.code === "in_battle") {
      return { kind: "refused", code: error.code, message: error.message };
    }
  }
  if (!res.ok) throw new Error(`Cast failed: ${res.status}`);
  return { kind: "cast", result: (await res.json()) as CastResponse };
}

/** Sleep at the farm (docs/design/time.md): a day passes, energy and health fill up. */
/** docs/design/combat.md: sleeping is refused during a battle. */
export class InBattleError extends Error {}

export async function sleep(): Promise<SleepResponse> {
  const res = await post("/me/sleep");
  if (res.status === 409 && ((await res.json()) as ApiErrorBody).error.code === "in_battle") throw new InBattleError("in_battle");
  if (!res.ok) throw new Error(`Sleep failed: ${res.status}`);
  return (await res.json()) as SleepResponse;
}

/** A town merchant's prices and stock (specs 023, 026, 027): the server's, never the app's. */
export async function getMerchant(merchant: Merchant["id"]): Promise<MerchantResponse> {
  const res = await apiFetch(`/me/${merchant}`);
  if (!res.ok) throw new Error(`${merchant} failed: ${res.status}`);
  return (await res.json()) as MerchantResponse;
}

/** Sell to a town buyer: the sale, or "not enough" if the backpack changed meanwhile. */
export async function sellTo(
  merchant: Merchant["id"],
  sale: SaleRequest,
): Promise<{ kind: "sold"; sale: SaleResponse } | { kind: "not_enough" }> {
  const res = await post(`/me/${merchant}/sales`, sale);
  if (res.status === 409) return { kind: "not_enough" };
  if (!res.ok) throw new Error(`Sale failed: ${res.status}`);
  return { kind: "sold", sale: (await res.json()) as SaleResponse };
}

/** Take a starter tool from a town merchant (docs/design/town.md): the new backpack, or "already have". */
export async function buyFrom(
  merchant: Merchant["id"],
  purchase: PurchaseRequest,
): Promise<{ kind: "bought"; purchase: PurchaseResponse } | { kind: "refused" }> {
  const res = await post(`/me/${merchant}/purchases`, purchase);
  // 409: already have the starter, or not enough Peachies (docs/design/town.md): the screen re-reads.
  if (res.status === 409) return { kind: "refused" };
  if (!res.ok) throw new Error(`Purchase failed: ${res.status}`);
  return { kind: "bought", purchase: (await res.json()) as PurchaseResponse };
}

// The field, docs/design/farming.md.

/** A plot's 10 slots (docs/design/farming.md: plot 1 is the house's, and today's field). */
export async function getField(plot = 1): Promise<FieldResponse["slots"]> {
  const res = await apiFetch(plot === 1 ? "/me/field" : `/me/field?plot=${plot}`);
  if (!res.ok) throw new Error(`Field failed: ${res.status}`);
  return ((await res.json()) as FieldResponse).slots;
}

/** A field action: the server's answer, or its refusal message (409). */
export type FieldResult<T> = { kind: "done"; result: T } | { kind: "refused"; message: string };

async function fieldAction<T>(path: string, body: unknown): Promise<FieldResult<T>> {
  const res = await post(`/me/field/${path}`, body);
  if (res.status === 409) return { kind: "refused", message: ((await res.json()) as ApiErrorBody).error.message };
  if (!res.ok) throw new Error(`Field ${path} failed: ${res.status}`);
  return { kind: "done", result: (await res.json()) as T };
}

/** docs/design/farming.md: the body names the plot only when it isn't plot 1 (old servers ignore it). */
const onPlot = (plot: number) => (plot === 1 ? {} : { plot });
export const plantSlot = (slot: number, plot: number, crop: CropId) => fieldAction<PlantingResponse>("plantings", { slot, crop, ...onPlot(plot) });
export const waterSlots = (slot?: number, plot = 1) => fieldAction<WateringResponse>("waterings", { ...(slot === undefined ? {} : { slot }), ...onPlot(plot) });
/** FARM-10: one action on every plot, all of it or none of it. */
export const fieldAll = (action: FieldAllAction, crop?: CropId) => fieldAction<FieldAllResponse>("all", { action, ...(crop ? { crop } : {}) });

// Barns, docs/design/animals.md.

export async function getBarns(): Promise<BarnsResponse> {
  const res = await apiFetch("/me/barns");
  if (!res.ok) throw new Error(`Barns failed: ${res.status}`);
  return (await res.json()) as BarnsResponse;
}

/** Build the next barn, named so a repeated tap can't build two: the new list and Bag, or the refusal. */
export async function buildBarn(barn: number): Promise<{ kind: "built"; answer: BarnBuildResponse } | { kind: "refused"; message: string }> {
  const res = await post("/me/barns", { barn });
  if (res.status === 409) return { kind: "refused", message: ((await res.json()) as ApiErrorBody).error.message };
  if (!res.ok) throw new Error(`Building a barn failed: ${res.status}`);
  return { kind: "built", answer: (await res.json()) as BarnBuildResponse };
}

// Livestock, docs/design/animals.md. A refusal (409) comes back as the server's words.

export type Answer<T> = { kind: "done"; answer: T } | { kind: "refused"; message: string };

async function livestock<T>(path: string, body: unknown, what: string): Promise<Answer<T>> {
  const res = await post(path, body);
  if (res.status === 409 || res.status === 400) {
    const err = (await res.clone().json().catch(() => null)) as ApiErrorBody | null;
    if (err?.error?.message && (res.status === 409 || err.error.code === "invalid_name")) return { kind: "refused", message: err.error.message };
  }
  if (!res.ok) throw new Error(`${what} failed: ${res.status}`);
  return { kind: "done", answer: (await res.json()) as T };
}

/** An answer with its body turned into something else; a refusal stays as it is. */
export const mappedAnswer = async <A, B>(request: Promise<Answer<A>>, to: (answer: A) => B): Promise<Answer<B>> => {
  const result = await request;
  return result.kind === "done" ? { kind: "done", answer: to(result.answer) } : result;
};

/** docs/design/crafting.md. */
export async function getWorkbench(): Promise<WorkbenchResponse> {
  const res = await apiFetch("/me/workbench");
  if (!res.ok) throw new Error(`Workbench failed: ${res.status}`);
  return (await res.json()) as WorkbenchResponse;
}
export const buildWorkbench = () => livestock<WorkbenchBuildResponse>("/me/workbench", {}, "Building a workbench");
export const craftItem = (itemId: CraftRequest["itemId"]) => livestock<CraftResponse>("/me/workbench/crafts", { itemId } satisfies CraftRequest, "Crafting");

/** docs/design/kitchen.md: the same calls for the kitchen, and eating from the Bag. */
export async function getKitchen(): Promise<WorkbenchResponse> {
  const res = await apiFetch("/me/kitchen");
  if (!res.ok) throw new Error(`Kitchen failed: ${res.status}`);
  return (await res.json()) as WorkbenchResponse;
}
export const buildKitchen = () => livestock<WorkbenchBuildResponse>("/me/kitchen", {}, "Building a kitchen");
export const cookItem = (itemId: CraftRequest["itemId"], pick?: CraftRequest["with"]) => livestock<CraftResponse>("/me/kitchen/crafts", { itemId, with: pick } satisfies CraftRequest, "Cooking");
export const eatItem = (itemId: string) => livestock<MealResponse>("/me/inventory/meals", { itemId }, "Eating");

/** ITEM-7: throw some away; a tool by its own id. */
export const throwAway = (itemId: string, quantity: number, toolId?: string | null) =>
  livestock<DiscardResponse>("/me/inventory/discards", { itemId, quantity, ...(toolId !== undefined && { toolId }) }, "Throwing away");

/** docs/design/smelters.md. */
export async function getSmelters(): Promise<SmeltersResponse> {
  const res = await apiFetch("/me/smelters");
  if (!res.ok) throw new Error(`Smelters failed: ${res.status}`);
  return (await res.json()) as SmeltersResponse;
}
export const buildSmelter = (smelter: number) => livestock<SmelterBuildResponse>("/me/smelters", { smelter }, "Building a smelter");
export const loadSmelters = (request: SmelterLoadRequest) => livestock<SmelterWorkResponse>("/me/smelters/loads", request, "Loading a smelter");
export const takeIngots = (request: SmelterTakeRequest) => livestock<SmelterWorkResponse>("/me/smelters/ingots", request, "Emptying a smelter");

/** docs/design/alchemy.md. */
export async function getAlchemy(): Promise<AlchemyResponse> {
  const res = await apiFetch("/me/alchemy");
  if (!res.ok) throw new Error(`Alchemy failed: ${res.status}`);
  return (await res.json()) as AlchemyResponse;
}
/** Taylor's clothes, docs/design/town.md (TOWN-8). */
export async function getClothier(): Promise<MerchantResponse> {
  const res = await apiFetch("/me/taylor");
  if (!res.ok) throw new Error(`Clothier failed: ${res.status}`);
  return (await res.json()) as MerchantResponse;
}
export const buyClothes = (itemId: string) => livestock<PurchaseResponse>("/me/taylor/purchases", { itemId }, "Buying clothes");
export const buyStand = (stand: number) => livestock<StandBuildResponse>("/me/alchemy", { stand }, "Buying an alchemy stand");
export const loadStands = (request: StandLoadRequest) => livestock<StandWorkResponse>("/me/alchemy/loads", request, "Loading an alchemy stand");
export const takePotions = (request: StandTakeRequest) => livestock<StandWorkResponse>("/me/alchemy/potions", request, "Emptying an alchemy stand");

/** docs/design/magic.md: the workbench's calls for scrolls, and enchanting. */
export async function getMagicTable(): Promise<WorkbenchResponse> {
  const res = await apiFetch("/me/magic-table");
  if (!res.ok) throw new Error(`Magic table failed: ${res.status}`);
  return (await res.json()) as WorkbenchResponse;
}
export const buyMagicTable = () => livestock<WorkbenchBuildResponse>("/me/magic-table", {}, "Buying a magic table");
export const makeScroll = (itemId: CraftRequest["itemId"]) => livestock<CraftResponse>("/me/magic-table/crafts", { itemId } satisfies CraftRequest, "Making a scroll");
export const enchantTool = (request: EnchantRequest) => livestock<EnchantResponse>("/me/magic-table/enchantments", request, "Enchanting");

/** docs/design/aquarium.md. */
export async function getAquarium(): Promise<AquariumResponse> {
  const res = await apiFetch("/me/aquarium");
  if (!res.ok) throw new Error(`Aquarium failed: ${res.status}`);
  return (await res.json()) as AquariumResponse;
}
export const buildAquarium = () => livestock<AquariumChangeResponse>("/me/aquarium", {}, "Building an aquarium");
export const addFish = (itemId: AquariumFishRequest["itemId"]) => livestock<AquariumChangeResponse>("/me/aquarium/fish", { itemId } satisfies AquariumFishRequest, "Adding a fish");
export const removeFish = (itemId: AquariumFishRequest["itemId"]) => livestock<AquariumChangeResponse>("/me/aquarium/removals", { itemId } satisfies AquariumFishRequest, "Removing a fish");

/** docs/design/bonfire.md. */
export async function getBonfire(): Promise<BonfireResponse> {
  const res = await apiFetch("/me/bonfire");
  if (!res.ok) throw new Error(`Bonfire failed: ${res.status}`);
  return (await res.json()) as BonfireResponse;
}
export const buildBonfire = () => livestock<BonfireBuildResponse>("/me/bonfire", {}, "Building a bonfire");

/** docs/design/creameries.md. */
export async function getCreameries(): Promise<CreameriesResponse> {
  const res = await apiFetch("/me/creameries");
  if (!res.ok) throw new Error(`Creameries failed: ${res.status}`);
  return (await res.json()) as CreameriesResponse;
}
export const buildCreamery = (creamery: number) => livestock<CreameryBuildResponse>("/me/creameries", { creamery }, "Building a creamery");
export const loadCreameries = (request: CreameryLoadRequest) => livestock<CreameryWorkResponse>("/me/creameries/loads", request, "Loading a creamery");
export const takeDairy = (request: CreameryTakeRequest) => livestock<CreameryWorkResponse>("/me/creameries/products", request, "Emptying a creamery");

export const buyCow = () => livestock<CowPurchaseResponse>("/me/cows", {}, "Buying a cow");
export const nameCow = (cowId: string, name: string) => livestock<BarnsResponse>("/me/cows/names", { cowId, name }, "Naming a cow");
export const moveCow = (cowId: string, barn: number) => livestock<BarnsResponse>("/me/cows/moves", { cowId, barn }, "Moving a cow");
export const milkCow = (cowId: string) => livestock<MilkingResponse>("/me/cows/milkings", { cowId }, "Milking");
export const milkAll = (barn: number) => livestock<MilkingResponse>("/me/cows/milkings", { barn }, "Milking");
export const fillTrough = (barn: number) => livestock<TroughFillResponse>("/me/barns/troughs", { barn }, "Filling the trough");

// Chicken coops, docs/design/animals.md: the same calls for coops and chickens.
export async function getCoops(): Promise<CoopsResponse> {
  const res = await apiFetch("/me/coops");
  if (!res.ok) throw new Error(`Coops failed: ${res.status}`);
  return (await res.json()) as CoopsResponse;
}
export const buildCoop = (coop: number) => livestock<CoopBuildResponse>("/me/coops", { coop }, "Building a coop");
export const fillCoopTrough = (coop: number) => livestock<CoopTroughFillResponse>("/me/coops/troughs", { coop }, "Filling the trough");
export const buyChicken = () => livestock<ChickenPurchaseResponse>("/me/chickens", {}, "Buying a chicken");
export const nameChicken = (chickenId: string, name: string) => livestock<CoopsResponse>("/me/chickens/names", { chickenId, name }, "Naming a chicken");
export const moveChicken = (chickenId: string, coop: number) => livestock<CoopsResponse>("/me/chickens/moves", { chickenId, coop }, "Moving a chicken");
export const gatherChicken = (chickenId: string) => livestock<GatheringResponse>("/me/chickens/gatherings", { chickenId }, "Gathering eggs");
export const gatherAll = (coop: number) => livestock<GatheringResponse>("/me/chickens/gatherings", { coop }, "Gathering eggs");

// Plots, docs/design/farming.md.

export async function getPlots(): Promise<PlotsResponse> {
  const res = await apiFetch("/me/plots");
  if (!res.ok) throw new Error(`Plots failed: ${res.status}`);
  return (await res.json()) as PlotsResponse;
}

/** Buy the next plot, named so a repeated tap can't buy two: the new list and Bag, or the refusal. */
export async function buyPlot(plot: number): Promise<{ kind: "bought"; answer: PlotPurchaseResponse } | { kind: "refused"; message: string }> {
  const res = await post("/me/plots", { plot });
  if (res.status === 409) return { kind: "refused", message: ((await res.json()) as ApiErrorBody).error.message };
  if (!res.ok) throw new Error(`Plot purchase failed: ${res.status}`);
  return { kind: "bought", answer: (await res.json()) as PlotPurchaseResponse };
}

/** A pickaxe swing in a tunnel (docs/design/gathering.md): the result, or why the server said no. */
export type SwingResult =
  | { kind: "swing"; result: SwingResponse }
  | { kind: "refused"; code: "no_tool_picked" | "no_pickaxe" | "too_tired" | "out_of_season" | "stage_locked" | "in_battle"; message: string };

export async function swingPick(tunnelId: SwingRequest["tunnelId"], stage?: StageAt): Promise<SwingResult> {
  const res = await post("/me/mining/swings", { tunnelId, stage } satisfies SwingRequest);
  if (res.status === 409) {
    const { error } = (await res.json()) as ApiErrorBody;
    if (error.code === "no_tool_picked" || error.code === "no_pickaxe" || error.code === "too_tired" || error.code === "out_of_season" || error.code === "stage_locked" || error.code === "in_battle") {
      return { kind: "refused", code: error.code, message: error.message };
    }
  }
  if (!res.ok) throw new Error(`Swing failed: ${res.status}`);
  return { kind: "swing", result: (await res.json()) as SwingResponse };
}

// Foraging, docs/design/gathering.md.

export type ForageResult =
  | { kind: "forage"; result: ForageResponse }
  | { kind: "refused"; code: "no_tool_picked" | "no_axe" | "too_tired" | "out_of_season" | "stage_locked" | "in_battle"; message: string };

export async function forage(woodlandId: ForageRequest["woodlandId"], stage?: StageAt): Promise<ForageResult> {
  const res = await post("/me/foraging/forages", { woodlandId, stage } satisfies ForageRequest);
  if (res.status === 409) {
    const { error } = (await res.json()) as ApiErrorBody;
    if (error.code === "no_tool_picked" || error.code === "no_axe" || error.code === "too_tired" || error.code === "out_of_season" || error.code === "stage_locked" || error.code === "in_battle") {
      return { kind: "refused", code: error.code, message: error.message };
    }
  }
  if (!res.ok) throw new Error(`Forage failed: ${res.status}`);
  return { kind: "forage", result: (await res.json()) as ForageResponse };
}

// Mini games, docs/design/mini-games.md: a call to start a round, and one to finish it.

export async function startRound(round: MiniStartRequest): Promise<{ kind: "ok"; result: MiniStartResponse } | { kind: "refused"; message: string }> {
  const res = await post("/me/mini-games", round);
  if (res.status === 409) return { kind: "refused", message: ((await res.json()) as ApiErrorBody).error.message };
  if (!res.ok) throw new Error(`Mini game failed: ${res.status}`);
  return { kind: "ok", result: (await res.json()) as MiniStartResponse };
}
/** What was earned, or null when the round was already over. */
export async function finishRound(round: MiniFinishRequest): Promise<MiniFinishResponse | null> {
  const res = await post("/me/mini-games/finishes", round);
  if (res.status === 409) return null;
  if (!res.ok) throw new Error(`Finishing a mini game failed: ${res.status}`);
  const done = (await res.json()) as MiniFinishResponse;
  nowHad((done.caught ?? []).map((f) => f.itemId));
  return done;
}

// Delving, docs/design/delving.md.

export async function getDelving(): Promise<DelvingResponse> {
  const res = await apiFetch("/me/delving");
  if (!res.ok) throw new Error(`Delving failed: ${res.status}`);
  return (await res.json()) as DelvingResponse;
}
/** A fight at a level already reached, or at the deepest. */
export const startDelve = (level?: number) => livestock<DelveFightResponse>("/me/delving/fights", { level } satisfies DelveFightRequest, "Delving");

/** docs/design/mine-bosses.md. */
export const startBossFight = (boss: BossId) => livestock<BossFightResponse>("/me/mining/bosses/fights", { boss } satisfies BossFightRequest, "The fight");

// Battles, docs/design/combat.md.

/** The active battle, if any (rule 2: a reload resumes it). */
export async function getBattle(): Promise<Battle | null> {
  const res = await apiFetch("/me/battle");
  if (!res.ok) throw new Error(`Battle failed: ${res.status}`);
  return ((await res.json()) as BattleResponse).battle;
}

export type TurnResult =
  | { kind: "turn"; result: BattleTurnResponse }
  | { kind: "moved"; battle: Battle } // stale turn or battle over: show it as it is now
  | { kind: "refused"; message: string };

/** One turn. Send the same requestId again to retry after a network failure (rule 3). */
export async function takeTurn(request: BattleTurnRequest): Promise<TurnResult> {
  const res = await post("/me/battle/turns", request);
  if (res.status === 409) {
    const body = (await res.json()) as ApiErrorBody & { battle?: Battle };
    if (body.battle) return { kind: "moved", battle: body.battle };
    return { kind: "refused", message: body.error.message };
  }
  if (!res.ok) throw new Error(`Turn failed: ${res.status}`);
  return { kind: "turn", result: (await res.json()) as BattleTurnResponse };
}

/**
 * COMBAT-6: leaving a battle's page is running away. An attack may still be on its way, so it runs from the turn the server
 * is at, and again if that moved on. True if it ran; false if the fight was already over.
 */
export async function leaveBattle(): Promise<boolean> {
  let battle = await getBattle();
  for (let tries = 0; battle?.status === "active" && tries < 3; tries += 1) {
    const answer = await takeTurn({ battleId: battle.id, turn: battle.turn, requestId: crypto.randomUUID(), action: "run" });
    if (answer.kind === "turn") return true;
    battle = answer.kind === "moved" ? answer.battle : null;
  }
  return false;
}

export async function getFarm(): Promise<FarmProfile | null> {
  const res = await apiFetch("/me/farm");
  if (!res.ok) throw new Error(`Farm check failed: ${res.status}`);
  return ((await res.json()) as FarmResponse).farm;
}

/** A random farm name from the server. */
export async function suggestFarmName(): Promise<string> {
  const res = await apiFetch("/me/farm/name-suggestion");
  if (!res.ok) throw new Error(`Farm name failed: ${res.status}`);
  return ((await res.json()) as FarmNameResponse).name;
}

/** Sets the farm up, or the server's words if it refuses the name (docs/design/player.md). */
export async function saveFarm(name: string, iconId: string): Promise<{ saved: true } | { refused: string }> {
  const res = await post("/me/farm", { name, iconId });
  const refused = await nameRefusal(res);
  if (refused) return { refused };
  if (!res.ok) throw new Error(`Saving the farm failed: ${res.status}`);
  return { saved: true };
}

/** Renames the farm and, if given, changes its picture (specs 047 and 049), or the server's words if it refuses the name. */
export async function renameFarm(name: string, iconId?: string): Promise<{ saved: FarmProfile } | { refused: string }> {
  const res = await apiFetch("/me/farm", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(iconId ? { name, iconId } : { name }) });
  const refused = await nameRefusal(res);
  if (refused) return { refused };
  if (!res.ok) throw new Error(`Renaming the farm failed: ${res.status}`);
  return { saved: ((await res.json()) as FarmResponse).farm! };
}

// Inventory, docs/design/items.md.

// docs/ux/design-system.md: the inventory starts loading when your page opens, so the backpack opens filled.
let prefetchedInventory: Promise<InventoryItem[]> | null = null;

export function prefetchInventory(): void {
  prefetchedInventory = getInventory();
  prefetchedInventory.catch(() => {}); // a failed early load is retried when the backpack opens
}

/** The prefetched inventory if there is one (used once), otherwise a fresh load. */
export function takeInventory(): Promise<InventoryItem[]> {
  const early = prefetchedInventory;
  prefetchedInventory = null;
  return early ? early.catch(() => getInventory()) : getInventory();
}

// The Community Center and Mailbox, docs/design/community.md.

export async function getCommunity(): Promise<CommunityResponse> {
  const res = await apiFetch("/me/community");
  if (!res.ok) throw new Error(`Community failed: ${res.status}`);
  return (await res.json()) as CommunityResponse;
}

/** Give some of this week's item: the new standings and Bag, or "not enough" (the screen re-reads). */
export async function giveToCommunity(quantity: number): Promise<{ kind: "given"; answer: CommunityGiftResponse } | { kind: "not_enough" }> {
  const res = await post("/me/community/gifts", { quantity });
  if (res.status === 409) return { kind: "not_enough" };
  if (!res.ok) throw new Error(`Gift failed: ${res.status}`);
  return { kind: "given", answer: (await res.json()) as CommunityGiftResponse };
}

export async function getMail(): Promise<MailResponse> {
  const res = await apiFetch("/me/mail");
  if (!res.ok) throw new Error(`Mail failed: ${res.status}`);
  return (await res.json()) as MailResponse;
}

/** GUILD-10: take a gift: the Mailbox and the Bag after, or "gone" if it was already taken. */
export async function takeGift(giftId: string): Promise<{ kind: "taken"; answer: GiftTakeResponse } | { kind: "gone" }> {
  const res = await post("/me/mail/gifts", { giftId });
  if (res.status === 404) return { kind: "gone" };
  if (!res.ok) throw new Error(`Take failed: ${res.status}`);
  return { kind: "taken", answer: (await res.json()) as GiftTakeResponse };
}

/** Take a letter's medal: the letters left and the Bag, or "gone" if it was already taken. */
export async function takeLetter(letterId: string): Promise<{ kind: "taken"; answer: MailTakeResponse } | { kind: "gone" }> {
  const res = await post("/me/mail/takes", { letterId });
  if (res.status === 404) return { kind: "gone" };
  if (!res.ok) throw new Error(`Take failed: ${res.status}`);
  return { kind: "taken", answer: (await res.json()) as MailTakeResponse };
}

// The News Board's jobs and everyone's hearts, docs/design/news-board.md.

export async function getJobs(): Promise<JobsResponse> {
  const res = await apiFetch("/me/jobs");
  if (!res.ok) throw new Error(`Jobs failed: ${res.status}`);
  return (await res.json()) as JobsResponse;
}

/** Finish a job: the board, hearts and Bag after it, or "refused" (too few, or it's gone: the screen re-reads). */
export async function finishJob(jobId: string): Promise<{ kind: "done"; answer: JobDoneResponse } | { kind: "refused" }> {
  const res = await post("/me/jobs/deliveries", { jobId });
  if (res.status === 409 || res.status === 404) return { kind: "refused" };
  if (!res.ok) throw new Error(`Job failed: ${res.status}`);
  return { kind: "done", answer: (await res.json()) as JobDoneResponse };
}

/** This month's blessing (docs/design/time.md; no session needed). */
export async function getBlessing(): Promise<BlessingResponse> {
  const res = await apiFetch("/blessing");
  if (!res.ok) throw new Error(`Blessing failed: ${res.status}`);
  return (await res.json()) as BlessingResponse;
}

export async function getInventory(): Promise<InventoryItem[]> {
  const res = await apiFetch("/me/inventory");
  if (!res.ok) throw new Error(`Inventory failed: ${res.status}`);
  const { items, tools } = (await res.json()) as InventoryResponse;
  setMyTools(tools ?? null);
  return items;
}

// Settings, docs/design/account.md.

/** The server's build stamp (no session needed). */
export async function getBuildInfo(): Promise<BuildInfo> {
  const res = await apiFetch("/version");
  if (!res.ok) throw new Error(`Version failed: ${res.status}`);
  return (await res.json()) as BuildInfo;
}

/** ACCOUNT-13: erases this farmer. How many of the passkey's farmers are left; with none, the session ended. */
export async function deleteFarmer(): Promise<number> {
  const res = await apiFetch("/me", { method: "DELETE" });
  if (!res.ok) throw new Error(`Delete failed: ${res.status}`);
  return res.status === 204 ? 0 : ((await res.json()) as FarmerDeletedResponse).farmersLeft;
}

/** ACCOUNT-18: ends this phone's session. */
export async function logOut(): Promise<void> {
  const res = await apiFetch("/me/session", { method: "DELETE" });
  // Already signed out is what was asked for.
  if (!res.ok && res.status !== 401) throw new Error(`Log out failed: ${res.status}`);
}

/** docs/design/account.md: this passkey's farmers. */
export async function getFarmers(): Promise<FarmersResponse> {
  const res = await apiFetch("/me/farmers");
  if (!res.ok) throw new Error(`Farmers failed: ${res.status}`);
  return (await res.json()) as FarmersResponse;
}

/** ACCOUNT-20, ACCOUNT-21: null when the session is on the other farmer, or the server's refusal. */
async function moveTo(res: Response): Promise<string | null> {
  if (res.status === 409 || res.status === 404) return ((await res.json()) as ApiErrorBody).error.message;
  if (!res.ok) throw new Error(`Switching farmers failed: ${res.status}`);
  return null;
}
export const switchFarmer = async (farmerId: string) => moveTo(await post("/me/farmers/switches", { farmerId }));
export const newFarmer = async () => moveTo(await post("/me/farmers"));

// Profile, docs/design/account.md.

/** Changes your name, or the server's words if it refuses the name (docs/design/player.md). */
export async function updateCharacter(userName: string): Promise<{ saved: Character } | { refused: string }> {
  const res = await apiFetch("/me/character", {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ userName }),
  });
  const refused = await nameRefusal(res);
  if (refused) return { refused };
  if (!res.ok) throw new Error(`Saving your profile failed: ${res.status}`);
  return { saved: ((await res.json()) as CharacterResponse).character! };
}

/** Saves the avatar, docs/ux/avatar.md (AVATAR-7), or the server's words about clothes that aren't there any more (AVATAR-21). */
export async function saveAvatar(avatar: Avatar): Promise<{ saved: Avatar } | { refused: string }> {
  const res = await apiFetch("/me/character/avatar", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(avatar) });
  if (res.status === 409) return { refused: ((await res.json()) as ApiErrorBody).error.message };
  if (!res.ok) throw new Error(`Saving the avatar failed: ${res.status}`);
  return { saved: ((await res.json()) as AvatarResponse).avatar };
}

// Guilds, docs/design/guilds.md. A refusal comes back with the server's code and words.

export type GuildAnswer<T> = { kind: "done"; answer: T } | { kind: "refused"; code: string; message: string };

async function guildAnswer<T>(res: Response, what: string): Promise<GuildAnswer<T>> {
  if (res.status === 400 || res.status === 403 || res.status === 404 || res.status === 409) {
    const { error } = (await res.json()) as ApiErrorBody;
    return { kind: "refused", code: error.code, message: error.message };
  }
  if (!res.ok) throw new Error(`${what} failed: ${res.status}`);
  return { kind: "done", answer: (await res.json()) as T };
}

export async function getGuilds(): Promise<GuildsResponse> {
  const res = await apiFetch("/me/guilds");
  if (!res.ok) throw new Error(`Guilds failed: ${res.status}`);
  return (await res.json()) as GuildsResponse;
}
export const getGuild = async (id: string) => guildAnswer<GuildView>(await apiFetch(`/me/guilds/hall?guild=${encodeURIComponent(id)}`), "Guild");
export const getGuildProfile = async (id: string, member: string) =>
  guildAnswer<GuildProfile>(await apiFetch(`/me/guilds/profile?guild=${encodeURIComponent(id)}&member=${encodeURIComponent(member)}`), "Profile");
export const createGuild = async (name: string) => guildAnswer<GuildAndBagResponse>(await post("/me/guilds", { name }), "Guild");
export const joinGuild = async (code: string) => guildAnswer<GuildView>(await post("/me/guilds/joins", { code }), "Join");
export const leaveGuild = async (guildId: string) => guildAnswer<GuildsResponse>(await post("/me/guilds/leaves", { guildId }), "Leave");
export const removeMember = async (guildId: string, memberId: string) => guildAnswer<GuildView>(await post("/me/guilds/removals", { guildId, memberId }), "Remove");
export const newGuildCode = async (guildId: string) => guildAnswer<GuildView>(await post("/me/guilds/codes", { guildId }), "Code");
/** GUILD-10: by mail to a fellow member; `tool` says which ones, as for the chest. */
export const sendGift = async (guildId: string, memberId: string, itemId: string, quantity: number, tool?: Pick<import("@shared/tools").OwnedTool, "usesLeft" | "rune">) =>
  guildAnswer<GiftSendResponse>(await post("/me/guilds/gifts", { guildId, memberId, itemId, quantity, ...(tool ? { usesLeft: tool.usesLeft, rune: tool.rune ?? null } : {}) }), "Gift");
export const moveChest = async (guildId: string, move: "put" | "take", itemId: string, quantity: number, tool?: Pick<import("@shared/tools").OwnedTool, "usesLeft" | "rune">) =>
  guildAnswer<GuildAndBagResponse>(await post("/me/guilds/chest", { guildId, move, itemId, quantity, ...(tool ? { usesLeft: tool.usesLeft, rune: tool.rune ?? null } : {}) }), "Chest");
