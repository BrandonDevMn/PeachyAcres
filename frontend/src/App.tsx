import { DEFAULT_AVATAR, wholeAvatar } from "@shared/avatar";
import type { Looks, RealMonth } from "@shared/types";
import { type ItemId, itemName } from "@shared/items";
import { ownedTools } from "@shared/tools";
import { myTools, setMyTools } from "./myTools";
import { useCallback, useEffect, useRef, useState } from "react";
import { balance } from "@shared/balance";
import type { Character, FarmProfile, GameDate, Month, PlotsResponse } from "@shared/types";
import type { DelvingResponse, EnemyId, SkillId } from "@shared/types";
import { TOOL_BROKE_EVENT, CHARACTER_LEVEL_EVENT, getAquarium, getAlchemy, getBonfire, getDogs, getMagicTable, InBattleError, SKILL_EVENT, STAGE_EVENT, getFarmers, getStages, getSkills, sessionIsAdmin, getBarns, getCoops, getWorkbench, getKitchen, getSmelters, getCreameries, getBattle, leaveBattle, getDelving, getField, getMail, getJobs, getBlessing, getPlots, OUTDATED_EVENT, RATE_LIMITED_EVENT, sleep, getCharacter, getFarm, getHealth, getFish, getInventory, getSession, prefetchInventory } from "./api";
import type { AdminPlayer, Battle, BattleEvent, SkillGain, SkillView, StageGain, StageSkill, StageView } from "@shared/types";
import { type Sum, fightMath, gatherMath, plotsMath, ranchMath } from "./math";
import { SKILL_NAME, skillIcon } from "./skills";
import type { InventoryItem } from "@shared/items";
import { type FarmCounts, goldOf, totalOf } from "./home";
import { OUT_OF_ENERGY_EVENT } from "./energy";
import OutOfEnergy from "./components/OutOfEnergy";
import { stageName, stageNumber } from "@shared/stages";
import { preloadIcons } from "./pwa/preload";
import LoadingScreen from "./components/LoadingScreen";
import { APP_ICON, BACK_TO, PAGES, barnMenu, coopMenu, farmMenu, plotMenu, pondMenu, tunnelMenu, woodlandMenu, type Page } from "./menus";
import { calm } from "./motion";
import { POND } from "@shared/ponds";
import { type PersonIcon, itemIcon, FARM_BANNERS, TOWN_BANNERS, enemyIcon, farmIcon, fieldIcon, menuIcon } from "./icons";
import { forgetKnown, known, remember } from "./known";
import { cantTell, useBuilt } from "./built";
import { shareGame } from "./share";
import { FIRST_FISH_EVENT } from "./fisheDex";
import FisheDexScreen, { FirstFish } from "./components/FisheDexScreen";
import type { FishId } from "@shared/fish";
import ActivityScreen from "./components/ActivityScreen";
import BattleScreen, { ENEMY_NAMES } from "./components/BattleScreen";
import DelvingScreen from "./components/DelvingScreen";
import { bossAt, bossOf } from "@shared/bosses";
import { DUNGEON } from "@shared/delving";
import MerchantScreen, { forgetShops } from "./components/MerchantScreen";
import { NewsBoardScreen } from "./components/NewsBoardScreen";
import RelationshipsScreen from "./components/RelationshipsScreen";
import CommunityScreen from "./components/CommunityScreen";
import { DiceScreen, LifeCounterScreen } from "./components/MiscScreens";
import CalendarScreen from "./components/CalendarScreen";
import MailboxScreen from "./components/MailboxScreen";
import FieldScreen, { rememberField } from "./components/FieldScreen";
import PlotsScreen from "./components/PlotsScreen";
import CowShop, { CHICKENS } from "./components/CowShop";
import { AdminLogScreen, AdminPlayerScreen, AdminScreen } from "./components/AdminScreens";
import WorkbenchScreen, { KitchenScreen } from "./components/WorkbenchScreen";
import SmeltersScreen from "./components/SmeltersScreen";
import AlchemyScreen from "./components/AlchemyScreen";
import BrewceScreen from "./components/BrewceScreen";
import TaylorScreen from "./components/TaylorScreen";
import CreameryScreen from "./components/CreameryScreen";
import MagicTableScreen from "./components/MagicTableScreen";
import AquariumScreen from "./components/AquariumScreen";
import BonfireScreen from "./components/BonfireScreen";
import CarpenterScreen from "./components/CarpenterScreen";
import { BarnScreen, BuildingScreen, ConsolidatedBuildingsScreen, BARNS, COOPS } from "./components/BarnsScreen";
import { BlackjackScreen, LolaScreen, SlotsScreen } from "./components/CasinoScreens";
import HayThereScreen from "./components/HayThereScreen";
import MiniGameScreen from "./components/miniGames/MiniGame";
import SolitaireScreen from "./components/SolitaireScreen";
import { forgetPlaces, openedPlace, recentPlaces, renamePlaces } from "./recentPlaces";
import { renameSavedGame, saveGame } from "./solitaire";
import { GuildAquariumScreen, GuildMemberScreen, GuildScreen, GuildsScreen, type MemberTank } from "./components/GuildScreens";
import { LibraryContext } from "./components/LibraryIcon";
import { GAME_PAGES, LIBRARY_PAGE, libraryFor } from "./libraryPages";
import { splitPart } from "./library";
import { playedStage } from "./stages";
import { LibraryScreen, WikiScreen, headOf } from "./components/LibraryScreens";
import { DogShop, DogsScreen } from "./components/DogScreens";
import FarmerPicker from "./components/FarmerPicker";
import { fishingAt, foragingAt, miningAt } from "./activities";
import { GILL_NETTER, MARNIE_TRINKETT, PETUNIA_POTTS, ROCKY_RHODES, DAISY_GRAZER } from "./merchants";
import { WOODLAND } from "@shared/woodlands";
import { TUNNEL } from "@shared/tunnels";
import { startAwake } from "./awake";
import { shows } from "./beta";
import { showSeason } from "./season";
import { startSound } from "./sound";
import { isOn, setOn, useSwitch } from "./switches";
import { type OfflinePlace, isOfflinePlace, lastFarmer, rememberFarmer } from "./offline";
import { keepForOffline } from "./pwa/offlineFiles";
import type { BuyerId } from "@shared/selling";
import { SHOPKEEPERS, firstName } from "./shopkeepers";
import Toasts, { type Toast } from "./components/Toasts";
import { Morning, Night } from "./components/SleepNight";
import { dateFromDayCount, hudDate } from "./calendar";
import CharacterScreen from "./components/CharacterScreen";
import FarmScreen from "./components/FarmScreen";
import UpdaterScreen from "./components/UpdaterScreen";
import { useWornArmor } from "./avatarArt";
import AvatarTab from "./components/AvatarTab";
import { ActionStage, OutfitContext, ShopScene } from "./components/AvatarScenes";
import Tabs from "./components/Tabs";
import BagScreen from "./components/BagScreen";
import { CharacterCard, FarmCard } from "./components/ProfileCards";
import TodosScreen from "./components/TodosScreen";
import SettingsScreen from "./components/SettingsScreen";
import AppShell, { type LauncherSection, type LauncherTile, type MenuBar } from "./components/AppShell";
import InstallGate from "./components/InstallGate";
import OfflineScreen from "./components/OfflineScreen";
import Frame from "./components/Frame";
import SignInScreen from "./components/SignInScreen";
import RoomScreen from "./components/rooms/RoomScreen";
import { useRoomNews } from "./rooms/live";
import { VisitorContext } from "./components/TownPage";
import { useMediaQuery } from "./hooks/useMediaQuery";
import { PHONE_QUERY, isStandalone, shouldShowInstallGate } from "./pwa/install";
import { registerServiceWorker } from "./pwa/register";

type Status =
  | "checking"
  | "signedOut"
  | "picking"
  | "noCharacter"
  | "noFarm"
  | "online"
  | "closed"
  | "offline"
  | "deleted"
  | "outdated"
  | "slowDown";

const STATUS_TEXT: Record<Exclude<Status, "offline" | "signedOut" | "picking" | "noCharacter" | "noFarm" | "deleted" | "outdated" | "slowDown">, string> = {
  checking: "Checking the farm gate...",
  online: "Coming soon",
  closed: "The farm is closed. Try again soon.",
};

/** The tile that opens a page, where its id isn't the page's own (SHELL-18). */
const TILE_OF: Partial<Record<Page, string>> = { "empty-launcher": "todos", inventory: "bag", mailbox: "mail", pond: "fishing", tunnel: "mining", woodland: "foraging" };

const banners: Partial<Record<Page, string>> = { ...FARM_BANNERS, ...TOWN_BANNERS, "hay-there": TOWN_BANNERS.lola, "tug-of-war": TOWN_BANNERS.lola, "dig-site": TOWN_BANNERS.lola, "chop-chop": TOWN_BANNERS.lola, room: TOWN_BANNERS.lola };

/** The pages with an action stage (AVATAR-23), and whose shop each place is (AVATAR-24). */
const STAGE_OF: { [P in Page]?: "fishing" | "mining" | "foraging" } = { pond: "fishing", tunnel: "mining", woodland: "foraging" };
const KEEPER_OF: { [P in Page]?: PersonIcon } = { gill: "gill", rocky: "rocky", petunia: "petunia", marnie: "marnie", community: "bonnie", walter: "walter", brewce: "brewce", daisy: "daisy", taylor: "taylor", lola: "lola", guilds: "buddy", library: "paige" };

export default function App() {
  const isPhone = useMediaQuery(PHONE_QUERY);
  // FE-14: production builds only.
  useEffect(() => {
    if (import.meta.env.PROD) void registerServiceWorker();
  }, []);
  const gated = shouldShowInstallGate({
    isPhone,
    standalone: isStandalone(),
    hostname: window.location.hostname,
  });

  return gated ? (
    <InstallGate />
  ) : (
    <Frame>
      <Game />
    </Frame>
  );
}

// The game only mounts once the gate is out of the way, so a gated phone asks the server nothing.
function Game() {
  const [status, setStatus] = useState<Status>(() => (isOn("offline") ? "offline" : "checking")); // OFF-4
  const [attempt, setAttempt] = useState(0);
  const [player, setPlayer] = useState<Character | null>(null);
  const [farm, setFarm] = useState<FarmProfile | null>(null);
  // docs/design/time.md: the night's cover, then the Sleep page says good morning with the new date (SLEEPUI-6).
  const [asleep, setAsleep] = useState(false);
  const [morning, setMorning] = useState<GameDate | null>(null);
  /** FARM-9: said with it, on a season's first morning. */
  const [plantsDone, setPlantsDone] = useState<Month>();
  // docs/ux/sleep.md: the farm as the sleep page opens, for its warnings (every plot, docs/design/farming.md).
  const [sleepField, setSleepField] = useState<FarmCounts | null>(null);
  // docs/design/farming.md: the plot page that's open.
  const [plot, setPlot] = useState(1);
  // docs/design/animals.md: the barn and coop pages that are open.
  const [barn, setBarn] = useState(1);
  const [coop, setCoop] = useState(1);
  // docs/ux/farm.md FARMUI-1: the farm page's stats, read when the game opens and on the farm page.
  const isBuilt = useBuilt(); // SHELL-17
  const [farmStats, setFarmStats] = useState<FarmStats>({});
  // docs/design/admin.md: admins see the Admin panel; the player it has open.
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminPick, setAdminPick] = useState<AdminPlayer | null>(null);
  // docs/ux/library.md LIBUI-5: the library pages opened, the last one showing. Each has its own number, so one opened
  // again starts at its top, while Back finds the one before as it was.
  const [trail, setTrail] = useState<{ id: string; n: number; group?: string; part?: string }[]>([]);
  const opened = useRef(0);
  /** Where a library icon was tapped; null from Shelf Help itself. */
  const [cameFrom, setCameFrom] = useState<Page | null>(null);
  const [libraryQuery, setLibraryQuery] = useState("");
  const reading = trail.at(-1);
  // docs/design/guilds.md: the guild and the member that are open.
  const [guildPick, setGuildPick] = useState<{ id: string; name: string } | null>(null);
  const [memberPick, setMemberPick] = useState<{ id: string; name: string } | null>(null);
  /** GUILDUI-10: the guildmate's tank being looked at. */
  const [memberTank, setMemberTank] = useState<MemberTank | null>(null);
  // docs/design/player.md: the farm's editor, from the banner.
  // docs/design/account.md: other farmers to go back to from a new one's setup.
  const [canGoBack, setCanGoBack] = useState(false);
  // docs/ux/app-shell.md: one page at a time, starting at the empty launcher (SHELL-15); Back goes
  // to a deep page's parent.
  const [page, setPage] = useState<Page>("empty-launcher");
  useEffect(startAwake, []); // MISC-9
  useEffect(startSound, []); // MISC-14
  const beta = useSwitch("beta"); // MISC-17
  // Which way the last menu change went: iOS-style slides (DS-7), a crossfade for jumps from the
  // launcher (SHELL-9).
  const [direction, setDirection] = useState<"push" | "pop" | "fade">("push");
  // docs/ux/design-system.md: Peachies for the HUD.
  const [gold, setGold] = useState<number | null>(null);
  // The Bag as last read (bug 2026-12-19: pages open with it at once, then refresh).
  /** BAG-11: whose Sell page is open. */
  const [shop, setShop] = useState<BuyerId>("gill");
  const [bag, setBag] = useState<InventoryItem[] | null>(null);
  const showItems = useCallback((items: InventoryItem[]) => {
    setGold(goldOf(items));
    setBag(items);
  }, []);
  // DS-11: all app toasts share one queue. Rewards and level-ups are never silently replaced.
  const [toasts, setToasts] = useState<Array<Toast & { id: number }>>([]);
  const nextToastId = useRef(0);
  const showToast = useCallback((t: Toast) => {
    setToasts((now) => [...now, { ...t, id: ++nextToastId.current }]);
  }, []);
  useRoomNews(player?.userName ?? null, page === "room", showToast); // ROOM-23
  /** How the player looks, for the toast of a new level. */
  const looks = useRef<Looks>({ avatar: DEFAULT_AVATAR, armor: null });
  // docs/design/player.md: re-read the character (level, maximums, progress); a failed read changes nothing.
  const refreshCharacter = () => {
    void getCharacter()
      .then((c) => c && setPlayer(c))
      .catch(() => {});
  };
  // docs/design/skills.md: the player's skills, read when the game opens and on Profile, and kept up by
  // every action's answer (SKILL_EVENT).
  const [skills, setSkills] = useState<SkillView[] | null>(null);
  /** ACT-2: the real month, for what its blessing adds. */
  const [realMonth, setRealMonth] = useState<RealMonth | undefined>();
  useEffect(() => {
    const onSkill = (e: Event) => {
      const gain = (e as CustomEvent<SkillGain>).detail;
      const { leveledUp, ...view } = gain;
      setSkills((now) => (now ? now.map((s) => (s.skill === view.skill ? view : s)) : now));
      if (leveledUp) {
        showToast({ icon: skillIcon(view.skill), text: `${SKILL_NAME[view.skill]} level ${view.level}!` });
        refreshCharacter(); // docs/design/player.md: the way to the next character level
      }
    };
    // docs/design/player.md: a character level-up wins over the skill's toast, and the new maximums show.
    const onLevel = (e: Event) => {
      const level = (e as CustomEvent<number>).detail;
      showToast({ who: looks.current, text: `You reached level ${level}! +${balance.player.energyPerLevel} energy, +${balance.player.healthPerLevel} health` });
      refreshCharacter();
    };
    window.addEventListener(SKILL_EVENT, onSkill);
    window.addEventListener(CHARACTER_LEVEL_EVENT, onLevel);
    return () => {
      window.removeEventListener(SKILL_EVENT, onSkill);
      window.removeEventListener(CHARACTER_LEVEL_EVENT, onLevel);
    };
  }, [showToast]);
  // docs/design/stages.md: read when the game opens and each new day,
  // and kept up by every find's answer.
  const [stages, setStages] = useState<StageView[] | null>(null);
  // ACT-12: the stage picked for each activity, until the game closes.
  const [levelPick, setLevelPick] = useState<number | undefined>(); // DELVEUI-2
  const [stagePicks, setStagePicks] = useState<Partial<Record<StageSkill, number>>>({});
  const dayCount = player?.date?.dayCount;
  const month = player?.date?.month;
  useEffect(() => {
    if (month) showSeason(month); // SHELL-24
  }, [month]);
  useEffect(() => {
    if (status !== "online") return;
    let cancelled = false;
    getStages()
      .then((list) => !cancelled && Array.isArray(list) && setStages(list))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [status, dayCount]);
  useEffect(() => {
    const onStage = (e: Event) => {
      const { movedUp, ...view } = (e as CustomEvent<StageGain>).detail;
      setStages((now) => [...(now ?? []).filter((s) => s.skill !== view.skill), view]);
      if (movedUp) showToast({ icon: skillIcon(view.skill), text: `${SKILL_NAME[view.skill]} stage ${stageName(stageNumber(view))}!` });
    };
    window.addEventListener(STAGE_EVENT, onStage);
    return () => window.removeEventListener(STAGE_EVENT, onStage);
  }, [showToast]);
  // DS-20: a tap that needed more energy than there is, on any page.
  const [needEnergy, setNeedEnergy] = useState<{ need: number | undefined } | null>(null);
  useEffect(() => {
    // A page's own answer (with the number) stays when the server's refusal of the same tap follows.
    const onShort = (e: Event) => setNeedEnergy((now) => now ?? { need: (e as CustomEvent<number | undefined>).detail ?? undefined });
    window.addEventListener(OUT_OF_ENERGY_EVENT, onShort);
    return () => window.removeEventListener(OUT_OF_ENERGY_EVENT, onShort);
  }, []);
  // DEX-6: the firsts to show, one after the other.
  const [firsts, setFirsts] = useState<FishId[]>([]);
  useEffect(() => {
    const onFirst = (e: Event) => setFirsts((now) => [...now, (e as CustomEvent<FishId>).detail]);
    window.addEventListener(FIRST_FISH_EVENT, onFirst);
    return () => window.removeEventListener(FIRST_FISH_EVENT, onFirst);
  }, []);
  // SKILL-12: a tool that broke says so, on every page, and the Bag is read again without it.
  useEffect(() => {
    const onBroke = (e: Event) => {
      const itemId = (e as CustomEvent<ItemId>).detail;
      showToast({ icon: itemIcon(itemId), text: `Your ${itemName(itemId)} broke.` });
      getInventory()
        .then(showItems)
        .catch(() => {});
    };
    window.addEventListener(TOOL_BROKE_EVENT, onBroke);
    return () => window.removeEventListener(TOOL_BROKE_EVENT, onBroke);
  }, [showToast, showItems]);
  const hideToast = useCallback(() => setToasts((now) => now.slice(1)), []);
  // docs/design/combat.md: the battle going on, if any. Read when the game opens, so a reload resumes it.
  const [battle, setBattle] = useState<Battle | null>(null);
  /** COMBAT-15: how it began, for the box of what happened. */
  const [opening, setOpening] = useState<BattleEvent[]>([]);
  const startBattle = (b: Battle, events: BattleEvent[] = []) => {
    setOpening(events);
    setBattle(b);
    go("battle");
  };
  useEffect(() => {
    if (status !== "online") return;
    getBattle()
      .then((b) => {
        setBattle(b);
        // COMBAT-6: closing the app isn't leaving, so the game opens on the fight.
        if (b?.status === "active") setPage("battle");
      })
      .catch(() => {});
  }, [status]);
  const pageNow = useRef(page);
  pageNow.current = page;
  const goOffline = useCallback(
    // OFF-5: a place that needs no connection stays open; the next one that does will find out.
    () => setStatus((now) => (now === "outdated" || now === "slowDown" || (now === "online" && isOfflinePlace(pageNow.current)) ? now : "offline")),
    [],
  );
  // OFF-3: the switch in Settings works at once.
  const offlineMode = useSwitch("offline");
  useEffect(() => {
    if (offlineMode) setStatus((now) => (now === "outdated" ? now : "offline"));
  }, [offlineMode]);
  // OFF-1: the place that's open with no connection, over whatever page was.
  const [offlinePlace, setOfflinePlace] = useState<OfflinePlace | null>(null);
  useEffect(() => {
    if (player) rememberFarmer(player); // OFF-6
  }, [player]);
  useEffect(() => {
    if (status === "signedOut" || status === "deleted") rememberFarmer(null);
    if (status !== "offline") setOfflinePlace(null);
    if (status === "online" && import.meta.env.PROD) void keepForOffline(); // OFF-7
  }, [status]);

  // docs/ux/design-system.md: fetch every icon in the background once; the loading screen waits for
  // them (at most 1.5 seconds) so the first screen appears complete.
  const [iconsReady, setIconsReady] = useState(false);
  useEffect(() => {
    let cancelled = false;
    void preloadIcons().then(() => !cancelled && setIconsReady(true));
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (isOn("offline")) return; // OFF-4
    let cancelled = false;
    // Signed in (docs/design/account.md), then a character (docs/design/player.md), then the farm set up (docs/design/player.md), then
    // the farm's health.
    getSession()
      .then(async (session) => {
        if (session === "signedOut") return "signedOut" as const;
        if (!cancelled) setIsAdmin(sessionIsAdmin()); // docs/design/admin.md
        if (askWho.current) {
          askWho.current = false;
          if ((await farmerCount()) > 1) return "picking" as const;
        }
        const character = await getCharacter();
        // ACCOUNT-21: a farmer being set up can be left for one that's ready.
        if (!character) void farmerCount().then((n) => !cancelled && setCanGoBack(n > 0));
        if (!character) return "noCharacter" as const;
        if (!cancelled) setPlayer(character);
        const farmProfile = await getFarm();
        if (!farmProfile) return "noFarm" as const;
        if (!cancelled) setFarm(farmProfile);
        const h = await getHealth();
        return h.db ? ("online" as const) : ("closed" as const);
      })
      .then((next) => !cancelled && !isOn("offline") && setStatus(next))
      .catch(() => !cancelled && goOffline());
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  // docs/tech/backend.md: the server can say this page is too old. That wins over every other screen,
  // so going offline never covers it up.
  useEffect(() => {
    const onOutdated = () => setStatus("outdated");
    window.addEventListener(OUTDATED_EVENT, onOutdated);
    return () => window.removeEventListener(OUTDATED_EVENT, onOutdated);
  }, []);

  // docs/tech/backend.md: too many requests shows "Slow down a little." (the reload screen still wins).
  useEffect(() => {
    const onRateLimited = () => setStatus((now) => (now === "outdated" ? now : "slowDown"));
    window.addEventListener(RATE_LIMITED_EVENT, onRateLimited);
    return () => window.removeEventListener(RATE_LIMITED_EVENT, onRateLimited);
  }, []);

  // A cold (re)start: the full-screen "Checking the farm gate..." (offline retry, Start over).
  const retry = () => {
    setStatus("checking");
    setAttempt((n) => n + 1);
  };

  // ACCOUNT-19: after signing in, more than one farmer means asking who's playing.
  const askWho = useRef(false);
  const onSignedIn = () => {
    askWho.current = true;
    advance();
  };

  // Moving on after sign-in or a setup step (DS-16): the current screen stays, its
  // button busy, until the next one is ready. No loading screen in between.
  const advance = () => setAttempt((n) => n + 1);

  // Going to another menu page slides the way iOS does: deeper from the right, back from the left.
  // The launcher jumps there with a crossfade (SHELL-9).
  const battleNow = useRef<Battle | null>(null);
  battleNow.current = battle;
  const endBattle = () => {
    battleNow.current = null;
    setBattle(null);
    setOpening([]);
  };
  const go = (next: Page, jump = false) => {
    setDirection(jump ? "fade" : depth(next) > depth(page) ? "push" : "pop");
    if (next === "inventory" || next === "sell") prefetchInventory(); // DS-16: the backpack opens filled
    const place = TILE_OF[next] ?? next;
    // SHELL-18: only what has a tile is a place; deep pages and battles aren't.
    if (player && launcherSections().some((s) => s.tiles.some((t) => t.id === place))) openedPlace(player.userName, place);
    // COMBAT-6: leaving the page is running away. Continue has already cleared a fight that's over.
    if (page === "battle" && next !== "battle" && battleNow.current) {
      const { enemy } = battleNow.current;
      endBattle();
      leaveBattle()
        .then((ran) => ran && showToast({ icon: enemyIcon(`${enemy}-1`), text: "You got away!" }))
        .catch(goOffline);
    }
    setMorning(null); // SLEEPUI-6: said once
    setPage(next);
  };
  const jump = (next: Page) => {
    if (next === "library") setLibraryQuery(""); // walking in, not coming back
    go(next, true);
  };
  /** LIBUI-5, LIBUI-6: opens a library page, from the library or from anywhere in the game. */
  const openWiki = (to: string) => {
    const entry = { ...splitPart(to), n: ++opened.current };
    if (page === "library-topic") {
      setDirection("push");
      return setTrail((now) => [...now, entry]);
    }
    // COMBAT-6: a fight is over once it's left, so Back goes to where it was found.
    setCameFrom(page === "library" ? null : page === "battle" ? (bossOf(battle?.enemy) ? "tunnel" : "delving") : page);
    setTrail([entry]);
    go("library-topic");
  };
  const closeWiki = () => {
    if (trail.length > 1) {
      setDirection("pop");
      return setTrail((now) => now.slice(0, -1));
    }
    go(cameFrom ?? "library");
  };
  /** BAG-11: a shop's Sell button. */
  const openSell = (to: BuyerId) => {
    setShop(to);
    go("sell");
  };
  const openSleep = () => {
    const plots = known<PlotsResponse>("plots")?.plots;
    setSleepField(plots ? totalOf(plots) : null);
    jump("sleep");
    getPlots()
      .then((p) => setSleepField(Array.isArray(p?.plots) ? totalOf(remember("plots", p).plots) : null))
      .catch(() => {});
  };

  // SHELL-10: the game reads the field and the backpack when it starts, so pages open complete. They
  // only decorate, so a failed read leaves them out instead of going offline.
  useEffect(() => {
    if (status !== "online") return;
    let cancelled = false;
    getInventory()
      .then((items) => !cancelled && Array.isArray(items) && showItems(items))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [status, showItems]);

  // docs/design/skills.md: the skills, when the game opens and each time Profile shows (a failed read
  // leaves them as they were).
  useEffect(() => {
    if (status !== "online" || (page !== "profile" && skills)) return;
    getSkills()
      .then(({ skills: list, month }) => {
        if (Array.isArray(list)) setSkills(list);
        setRealMonth(month);
      })
      .catch(() => {});
  }, [status, page]);

  // FARMUI-1: the farm's stats (plots, barns and cows, coops and chickens, dogs), read when the game
  // opens and each time the farm page shows. A failed read leaves that stat out.
  // Todos (TODO-3) reads them again each time it shows too, and its buttons wait for the answers.
  // So does waking up: a new day (SHELL-10).
  const readsFarm = page === "farm" || page === "empty-launcher" ? page : morning ? `day-${morning.dayCount}` : null;
  const readOn = useRef<number | null>(null);
  const [farmRead, setFarmRead] = useState(false);
  // Another farmer: whatever is still on its way belongs to the last one.
  const farmerNow = useRef(0);
  const lastRead = useRef(0);
  useEffect(() => {
    if (status !== "online" || (!readsFarm && readOn.current !== null)) return;
    // Leaving the page doesn't stop a read: the next page opens with it (DS-15).
    const farmer = farmerNow.current;
    const gone = () => farmerNow.current !== farmer;
    const read = ++lastRead.current;
    setFarmRead(false);
    // SHELL-10: each plot's field and the mailbox too, once a day,
    // so Plots and Mailbox open complete.
    const today = player?.date?.dayCount ?? 0;
    const newDay = readOn.current !== today;
    readOn.current = today;
    if (newDay) {
      getFish()
        .then((f) => Array.isArray(f?.had) && remember("fish", f.had))
        .catch(() => {});
      getDelving()
        .then((d) => typeof d?.deepest === "number" && remember("delving", d))
        .catch(() => {});
      getMail()
        .then((m) => {
          if (Array.isArray(m?.letters)) remember("mail", m.letters);
          if (Array.isArray(m?.gifts)) remember("gifts", m.gifts);
        })
        .catch(() => {});
      getWorkbench()
        .then((w) => (Array.isArray(w?.recipes) ? remember("workbench", w) : cantTell("workbench")))
        .catch(() => cantTell("workbench"));
      getKitchen()
        .then((k) => (Array.isArray(k?.recipes) ? remember("kitchen", k) : cantTell("kitchen")))
        .catch(() => cantTell("kitchen"));
      getSmelters()
        .then((s) => (Array.isArray(s?.smelters) ? remember("smelters", s) : cantTell("smelters")))
        .catch(() => cantTell("smelters"));
      getCreameries()
        .then((c) => (Array.isArray(c?.creameries) ? remember("creameries", c) : cantTell("creameries")))
        .catch(() => cantTell("creameries"));
      getAlchemy()
        .then((a) => (Array.isArray(a?.stands) ? remember("alchemy", a) : cantTell("alchemy")))
        .catch(() => cantTell("alchemy"));
      getMagicTable()
        .then((m) => (Array.isArray(m?.recipes) ? remember("magic-table", m) : cantTell("magic-table")))
        .catch(() => cantTell("magic-table"));
      getAquarium()
        .then((a) => (Array.isArray(a?.fish) ? remember("aquarium", a) : cantTell("aquarium")))
        .catch(() => cantTell("aquarium"));
      getBonfire()
        .then((b) => (typeof b?.built === "boolean" ? remember("bonfire", b) : cantTell("bonfire")))
        .catch(() => cantTell("bonfire"));
      // The News Board and Relationships (docs/design/news-board.md).
      getJobs()
        .then((b) => Array.isArray(b?.jobs) && Array.isArray(b.hearts) && remember("jobs", b))
        .catch(() => {});
      getBlessing()
        .then((b) => typeof b?.month === "number" && remember("blessing", b))
        .catch(() => {});
    }
    const set = (next: FarmStats) => !gone() && setFarmStats((now) => ({ ...now, ...next }));
    const plots = getPlots()
      .then((p) => {
        if (gone() || !Array.isArray(p?.plots)) return;
        set({ plots: remember("plots", p).plots.length });
        if (newDay) for (const { plot: n } of p.plots) getField(n).then((slots) => rememberField(n, slots)).catch(() => {});
      })
      .catch(() => {});
    const barns = getBarns()
      .then((b) => (Array.isArray(b?.barns) ? BARNS.normalize(b) && set({ barns: b.barns.length, cows: b.barns.reduce((n, x) => n + x.stalls.filter(Boolean).length, 0) }) : cantTell("barns")))
      .catch(() => cantTell("barns"));
    const coops = getCoops()
      .then((c) => (Array.isArray(c?.coops) ? COOPS.normalize(c) && set({ coops: c.coops.length, chickens: c.coops.reduce((n, x) => n + x.nests.filter(Boolean).length, 0) }) : cantTell("coops")))
      .catch(() => cantTell("coops"));
    const dogs = getDogs()
      .then((d) => {
        if (gone()) return;
        if (!Array.isArray(d?.kennels)) return cantTell("dogs");
        const all = remember("dogs", d).kennels.flatMap((k) => k.dogs.filter((x) => x !== null));
        set({ dogs: all.length });
      })
      .catch(() => cantTell("dogs"));
    void Promise.all([plots, barns, coops, dogs]).then(() => lastRead.current === read && setFarmRead(true));
  }, [status, readsFarm]);

  // docs/design/time.md: the night lasts about 2 seconds (longer only if the server is slow).
  // docs/ux/sleep.md: a tap on the night ends its wait (the server's answer is still awaited).
  const wake = useRef<(() => void) | null>(null);
  const goToSleep = async () => {
    setAsleep(true);
    try {
      const night = new Promise<void>((r) => {
        wake.current = r;
        window.setTimeout(r, calm() ? CALM_NIGHT_MS : NIGHT_MS);
      });
      const [woke] = await Promise.all([sleep(), night]);
      setPlayer((p) => (p ? { ...p, stats: woke.stats, date: woke.date } : p));
      setAsleep(false);
      setPlantsDone(woke.plantsDone);
      setMorning(woke.date);
    } catch (e) {
      setAsleep(false);
      if (e instanceof InBattleError) {
        // docs/design/combat.md: finish the battle first; the banner leads back to it.
        void getBattle().then(setBattle).catch(goOffline);
        return;
      }
      goOffline();
    }
  };

  /** docs/design/combat.md: where Continue goes. Losing sends you home to sleep. */
  /** BATTLEUI-1: where the fight is. Older battles were in the gathering places. */
  const battlePlace = (b: Battle) => (b.placeId === DUNGEON.id ? DUNGEON : bossOf(b.enemy) || b.enemy === "rattlebones" ? TUNNEL : b.enemy === "pond-serpent" ? POND : WOODLAND).name;
  const afterBattle = (b: Battle) => {
    endBattle();
    if (b.status === "lost") openSleep();
    else if (b.placeId === DUNGEON.id) go(shows("delving", beta) ? "delving" : "empty-launcher");
    else go(bossOf(b.enemy) || b.enemy === "rattlebones" ? "tunnel" : b.enemy === "pond-serpent" ? "pond" : "woodland");
  };

  // After "Delete this farmer" (ACCOUNT-14): forget them, then ask who's playing, or start from the top later.
  const onDeleted = (left: number) => {
    if (player) {
      saveGame(player.userName, null); // SOLI-10
      forgetPlaces(player.userName); // SHELL-18
    }
    rememberFarmer(null); // OFF-6
    setLevelPick(undefined);
    setPlayer(null);
    setFarm(null);
    setPage("empty-launcher");
    setGold(null);
    setFarmStats({});
    readOn.current = null;
    farmerNow.current += 1;
    setMyTools(null);
    forgetKnown(); // docs/ux/design-system.md
    forgetShops();
    setStatus(left > 0 ? "picking" : "deleted");
  };


  // SHELL-14: the launcher's sections and tiles.
  const launcherSections = (): LauncherSection[] => [
    {
      title: "You",
      tiles: [
        { id: "todos", label: "Todos", iconSrc: menuIcon("todos"), onClick: () => jump("empty-launcher") }, // docs/ux/todos.md
        { id: "bag", label: "Bag", iconSrc: menuIcon("inventory"), onClick: () => jump("inventory") },
        { id: "fishe-dex", label: "Fishe-dex", iconSrc: menuIcon("lib-fishe-dex"), onClick: () => jump("fishe-dex") }, // docs/ux/fishe-dex.md
        { id: "profile", label: "Profile", iconSrc: menuIcon("profile"), onClick: () => jump("profile") },
        { id: "relationships", label: "Relationships", iconSrc: menuIcon("relationships"), onClick: () => jump("relationships") }, // docs/design/news-board.md
      ],
    },
    {
      title: "Activities",
      tiles: [
        { id: "fishing", label: "Fishing", iconSrc: menuIcon(POND.picture), onClick: () => jump("pond") },
        { id: "mining", label: "Mining", iconSrc: menuIcon(TUNNEL.picture), onClick: () => jump("tunnel") },
        { id: "foraging", label: "Foraging", iconSrc: menuIcon(WOODLAND.picture), onClick: () => jump("woodland") },
        ...(shows("delving", beta) ? [{ id: "delving", label: "Delving", iconSrc: menuIcon(DUNGEON.picture), onClick: () => jump("delving") }] : []), // docs/ux/delving.md
      ],
    },
    {
      title: "Your farm",
      tiles: [
        { id: "farm", label: farm?.name ?? "Your farm", ariaLabel: "Farm", iconSrc: farmIcon(farm?.iconId ?? "cottage"), onClick: () => jump("farm") },
        { id: "plots", label: "Plots", iconSrc: fieldIcon("soil"), onClick: () => jump("plots") },
        // SHELL-17: only what the player has.
        ...(
          [
            { building: "barns", id: "barns", label: "Barns", iconSrc: menuIcon("barns"), onClick: () => jump("barns") },
            { building: "coops", id: "coops", label: "Coops", iconSrc: menuIcon("coops"), onClick: () => jump("coops") },
            { building: "dogs", id: "dogs", label: "Kennels", iconSrc: menuIcon("kennels"), onClick: () => jump("dogs") },
            { building: "workbench", id: "workbench", label: "Workbench", iconSrc: menuIcon("workbench"), onClick: () => jump("workbench") }, // docs/ux/workbench.md
            { building: "kitchen", id: "kitchen", label: "Kitchen", iconSrc: menuIcon("kitchen"), onClick: () => jump("kitchen") },
            { building: "smelters", id: "smelters", label: "Smelters", iconSrc: menuIcon("smelters"), onClick: () => jump("smelters") }, // docs/ux/smelters.md
            { building: "creameries", id: "creamery", label: "Creamery", iconSrc: menuIcon("creamery"), onClick: () => jump("creamery") }, // docs/ux/creameries.md
            { building: "alchemy", id: "alchemy", label: "Alchemy", iconSrc: menuIcon("alchemy"), onClick: () => jump("alchemy") }, // docs/ux/alchemy.md
            { building: "magic-table", id: "magic-table", label: "Magic Table", iconSrc: menuIcon("magic-table"), onClick: () => jump("magic-table") }, // docs/ux/magic.md
            { building: "aquarium", id: "aquarium", label: "Aquarium", iconSrc: menuIcon("aquarium"), onClick: () => jump("aquarium") }, // docs/ux/aquarium.md
            { building: "bonfire", id: "bonfire", label: "Bonfire", iconSrc: menuIcon("bonfire"), onClick: () => jump("bonfire") }, // docs/ux/bonfire.md
          ] as const
        ).filter((t) => isBuilt(t.building)),
        { id: "sleep", label: "Sleep", iconSrc: menuIcon("sleep"), onClick: openSleep },
        { id: "mail", label: "Mail", iconSrc: menuIcon("mailbox"), onClick: () => jump("mailbox") },
        { id: "calendar", label: "Calendar", iconSrc: menuIcon("calendar"), onClick: () => jump("calendar") }, // docs/ux/calendar.md
      ],
    },
    {
      // TOWN-1: the town's order, then the News Board.
      title: "Town",
      tiles: TOWN.map((t) => ({ id: t, label: t === "news" ? PAGES[t].name : PAGES[t].tagline!, tagline: PAGES[t].tagline, ariaLabel: `${PAGES[t].name}, ${PAGES[t].tagline}`, iconSrc: PAGES[t].iconSrc, onClick: () => jump(t) })),
    },
    {
      title: "Miscellaneous",
      tiles: [
        { id: "dice", label: "Dice", iconSrc: menuIcon("dice"), onClick: () => jump("dice") }, // docs/ux/misc.md
        { id: "life-counter", label: "Life Counter", iconSrc: menuIcon("life-counter"), onClick: () => jump("life-counter") }, // docs/ux/misc.md
        { id: "solitaire", label: "Solitaire", iconSrc: menuIcon("solitaire"), onClick: () => jump("solitaire") }, // docs/ux/solitaire.md
        { id: "settings", label: "Settings", iconSrc: menuIcon("settings"), onClick: () => jump("settings") },
        { id: "updater", label: "Updater", iconSrc: menuIcon("updater"), onClick: () => jump("updater") }, // docs/ux/misc.md
        { id: "share", label: "Share", iconSrc: menuIcon("share"), onClick: () => void shareGame(showToast) }, // ACCOUNT-15
        ...(isAdmin ? [{ id: "admin", label: "Admin", iconSrc: menuIcon("admin"), onClick: () => jump("admin") }] : []), // docs/design/admin.md
      ],
    },
  ];

  const sections = launcherSections();
  /** SHELL-4: the tile of the page they're on; a page without one has its parent's, and a battle Delving's, or the mine's for a boss. */
  const tileFor = (at: Page): LauncherTile | undefined => {
    const up = at === "battle" ? (bossOf(battle?.enemy) ? "tunnel" : "delving") : at === "sell" ? shop : PAGES[at].parent;
    return sections.flatMap((x) => x.tiles).find((t) => t.id === (TILE_OF[at] ?? at)) ?? (up && tileFor(up));
  };

  // Menu screens get the menu top bar (docs/ux/app-shell.md). Each page's icon, pop-up text and back row come
  // from PAGES in menus.ts (specs 006 to 008).
  const inMenu = (status === "online" || status === "closed") && player;
  const config =
    page === "farm" && farm
      ? farmMenu({ name: farm.name, iconSrc: farmIcon(farm.iconId) })
      : page === "plot"
        ? plotMenu(plot)
      : page === "barn"
        ? barnMenu(barn)
      : page === "coop"
        ? coopMenu(coop)
      : page === "library-topic" && reading
        ? { ...PAGES["library-topic"], ...headOf(reading.id) }
      : page === "guild" && guildPick
        ? { ...PAGES.guild, name: guildPick.name }
      : page === "guild-member" && memberPick
        ? { ...PAGES["guild-member"], name: memberPick.name }
      : page === "guild-aquarium" && memberTank
        ? { ...PAGES["guild-aquarium"], name: `${memberTank.name}${memberTank.name.endsWith("s") ? "'" : "'s"} aquarium` }
      : page === "admin-player" && adminPick
        ? { ...PAGES["admin-player"], name: adminPick.userName ?? "Player" }
      : page === "sell"
        ? { ...PAGES.sell, name: `Sell to ${firstName(shop)}`, parent: shop }
      : page === "pond"
        ? pondMenu(POND)
        : page === "tunnel"
          ? tunnelMenu(TUNNEL)
          : page === "woodland"
            ? woodlandMenu(WOODLAND)
            : page === "battle" && battle
              ? { ...PAGES.battle, name: battlePlace(battle) }
              : PAGES[page];
  // BATTLEUI-1: a boss is fought in the mine.
  const banner = banners[page === "battle" && bossOf(battle?.enemy) ? "tunnel" : page === "sell" ? shop : page === "guild-aquarium" ? "aquarium" : page];
  // AVATAR-23, AVATAR-24: the avatars at work and in the shops, inside the page's picture.
  const stage = STAGE_OF[page];
  const keeper = KEEPER_OF[page];
  const ownAvatar = wholeAvatar(player?.avatar ?? {});
  const armor = useWornArmor(bag);
  looks.current = { avatar: ownAvatar, armor };
  const scene = stage ? <ActionStage skill={stage} avatar={ownAvatar} items={bag} /> : keeper ? <ShopScene person={keeper} avatar={ownAvatar} items={bag} /> : undefined;
  const back = config.parent && BACK_TO[config.parent];
  const before = trail.at(-2);
  const wikiBack = before ? `Back to ${headOf(before.id).name}` : cameFrom ? "Back to where you were" : BACK_TO.library!;
  // The boss of the stage being played, or of the fight.
  const mine = stages?.find((s) => s.skill === "mining");
  const bossHere = page === "battle" ? bossOf(battle?.enemy) : mine ? bossAt(stageNumber(playedStage(mine, stagePicks.mining))) : null;
  // MATH-1: the sums of this page, worked out when the button is tapped. Not before the levels are known.
  const levelOf = (skill: SkillId) => skills?.find((s) => s.skill === skill)?.level ?? 1;
  const using = { month: realMonth, tools: myTools() ?? (bag ? ownedTools(bag) : null) };
  const stageOf = (skill: "mining" | "foraging") => {
    const furthest = stages?.find((s) => s.skill === skill);
    return furthest && playedStage(furthest, stagePicks[skill]);
  };
  const fight = (enemy: EnemyId | null, name: string | undefined, stage: number) => () => fightMath({ enemy, name, stage, level: levelOf("combat"), tools: using.tools });
  const deepest = known<DelvingResponse>("delving")?.deepest ?? 1;
  const SUMS: Partial<Record<Page, () => Sum[]>> = {
    pond: () => gatherMath({ skill: "fishing", level: levelOf("fishing"), ...using }),
    tunnel: bossHere ? fight(bossHere.id, bossHere.name, 1) : () => gatherMath({ skill: "mining", level: levelOf("mining"), at: stageOf("mining"), ...using }),
    woodland: () => gatherMath({ skill: "foraging", level: levelOf("foraging"), at: stageOf("foraging"), ...using }),
    plots: () => plotsMath({ level: levelOf("farming"), ...using }),
    barns: () => ranchMath("barns", { level: levelOf("ranching"), ...using }),
    coops: () => ranchMath("coops", { level: levelOf("ranching"), ...using }),
    dogs: () => ranchMath("dogs", { level: levelOf("ranching"), ...using }),
    delving: fight(null, undefined, Math.min(levelPick ?? deepest, deepest)),
    ...(battle ? { battle: fight(battle.enemy, ENEMY_NAMES[battle.enemy], battle.level ?? 1) } : {}),
  };
  const mathHere = skills ? SUMS[page] : undefined;
  const menu: MenuBar | undefined = inMenu
    ? {
        name: config.name,
        bannerSrc: page === "solitaire" ? undefined : (banner ?? (config.iconSrc || APP_ICON)), // SOLI-2
        bannerFit: banner ? "cover" : "contain",
        curved: page === "aquarium" || page === "guild-aquarium" || page === "bonfire", // SHELL-21
        solidBar: page === "solitaire" || page === "hay-there",
        still: page === "aquarium" || page === "guild-aquarium" || page === "bonfire" || page === "solitaire", // SHELL-22
        bannerAlt: banner ? "" : config.name,
        player,
        gold,
        back: page === "library-topic" ? { ariaLabel: wikiBack, onClick: closeWiki } : config.parent && back ? { ariaLabel: back, onClick: () => go(config.parent!) } : undefined,
        library: libraryFor(page, bossHere),
        rules: GAME_PAGES.includes(page),
        math: mathHere,
        inBanner: scene,
        launcher: sections,
        hereSrc: tileFor(page)?.iconSrc ?? (config.iconSrc || APP_ICON),
        recent: recentPlaces(player.userName),
        scrollKey: page === "library-topic" ? `library-topic-${reading?.n}` : page,
      }
    : undefined;

  // OFF-1: a place that works with no connection: its own page, with Back to the offline one, and no bar.
  const visitor = player ?? (status === "offline" ? lastFarmer() : null);
  const alone = status === "offline" && visitor ? offlinePlace : null;
  const place = alone && (alone === "library-topic" ? { name: headOf(reading!.id).name, banner: headOf(reading!.id).iconSrc } : { name: PAGES[alone].name, banner: banners[alone] });
  const frame: MenuBar | undefined =
    menu ??
    (alone && place
      ? {
          name: place.name,
          bannerSrc: place.banner,
          bannerFit: alone === "library-topic" ? "contain" : "cover",
          bannerAlt: "",
          still: alone === "solitaire",
          noBar: true,
          library: LIBRARY_PAGE[alone],
          rules: GAME_PAGES.includes(alone),
          player: {},
          back:
            alone === "library-topic"
              ? { ariaLabel: wikiBack, onClick: () => (before ? setTrail((now) => now.slice(0, -1)) : setOfflinePlace(cameFrom && isOfflinePlace(cameFrom) ? cameFrom : "library")) }
              : { ariaLabel: "Back to the offline page", onClick: () => setOfflinePlace(null) },
          scrollKey: `offline-${alone}${alone === "library-topic" ? `-${reading?.n}` : ""}`,
        }
      : undefined);
  /** The places that work without the server (OFF-1), online or not. */
  const phonePlace = (at: OfflinePlace, onWiki: (id: string) => void) =>
    at === "dice" ? (
      <DiceScreen />
    ) : at === "life-counter" ? (
      <LifeCounterScreen />
    ) : at === "solitaire" ? (
      <SolitaireScreen farmer={visitor!.userName} onItems={showItems} />
    ) : at === "library" ? (
      <LibraryScreen query={libraryQuery} onQuery={setLibraryQuery} onOpen={onWiki} />
    ) : (
      reading && (
        <WikiScreen
          key={reading.n}
          id={reading.id}
          group={reading.group}
          part={reading.part}
          onPart={() => setTrail((now) => [...now.slice(0, -1), { ...now.at(-1)!, part: undefined }])}
          onGroup={(group) => setTrail((now) => [...now.slice(0, -1), { ...now.at(-1)!, group }])}
          onOpen={onWiki}
        />
      )
    );
  /** OFF-1: the same with no connection. */
  const openWikiAlone = (to: string) => {
    const entry = { ...splitPart(to), n: ++opened.current };
    if (alone !== "library-topic") setCameFrom(alone === "library" ? null : alone);
    setTrail((now) => (alone === "library-topic" ? [...now, entry] : [entry]));
    setOfflinePlace("library-topic");
  };

  // Each screen gets its entrance (DS-7): menu to menu slides by direction, anything
  // else (setup steps, first arrival at the empty launcher) rises in gently. Decided once per screen,
  // so later re-renders never restart the animation.
  const reads = page === "library-topic" || alone === "library-topic" ? `-${reading?.n}` : "";
  const screenKey = inMenu ? `menu-${page}${reads}` : alone ? `offline-${alone}${reads}` : status;
  const motionRef = useRef({ key: screenKey, cls: "screen-step" });
  if (motionRef.current.key !== screenKey) {
    const fromMenu = motionRef.current.key.startsWith("menu-");
    motionRef.current = { key: screenKey, cls: inMenu && fromMenu ? `screen-${direction}` : "screen-step" };
  }

  // Cold start (DS-16): the full-screen loading screen, until the first screen is ready
  // and the icons have loaded.
  if (status === "checking" || (!iconsReady && status !== "offline" && status !== "outdated" && status !== "slowDown")) {
    return <LoadingScreen />;
  }

  /** BAG-6 to BAG-7, and the Avatar and Wardrobe tabs beside it (AVATAR-1). */
  function profilePage() {
    const mine = (
      <div className="flex flex-col gap-4">
        {/* BAG-6, ACCOUNT-6: the character card, with its pencil. */}
        <CharacterCard
          player={player!}
          looks={{ avatar: ownAvatar, armor }}
          onSaved={(saved) => {
            renameSavedGame(player!.userName, saved.userName); // SOLI-10
            renamePlaces(player!.userName, saved.userName); // SHELL-18
            setPlayer(saved);
          }}
          onOffline={goOffline}>
          {player!.level !== undefined && (
            // docs/design/player.md: the character level and the way to the next.
            <p data-testid="character-level" className="text-sm">
              <span className="font-semibold">Level {player!.level}</span>
              {player!.levelProgress && (
                <span className="text-bark/70">
                  {" · "}
                  {plural(player!.levelProgress.next - player!.levelProgress.sum, "more skill level", "more skill levels")} to level {player!.level + 1}
                </span>
              )}
            </p>
          )}
        </CharacterCard>
        {skills && (
          // docs/design/skills.md: each skill's level and XP.
          <section aria-labelledby="skills-title" className="rounded-2xl bg-card p-3 shadow-sm">
            <h2 id="skills-title" className="font-rounded text-lg font-bold">
              Skills
            </h2>
            <ul aria-label="Skills" className="flex flex-col gap-2 pt-1">
              {skills.map((s) => (
                <li key={s.skill} data-testid={`skill-${s.skill}`} className="flex items-center gap-3">
                  <img src={skillIcon(s.skill)} alt="" width={32} height={32} className="h-8 w-8 shrink-0 rounded-lg bg-peach-100" />
                  <div className="min-w-0 flex-1">
                    <p className="flex justify-between text-sm">
                      <span className="font-semibold">
                        {SKILL_NAME[s.skill]} · Level {s.level}
                      </span>
                    </p>
                    <div
                      role="progressbar"
                      aria-label={`${SKILL_NAME[s.skill]} XP`}
                      aria-valuemin={0}
                      aria-valuemax={s.xpToNext}
                      aria-valuenow={s.xp}
                      aria-valuetext={`${s.xp} of ${s.xpToNext} XP`}
                      className="mt-0.5 flex items-center gap-2"
                    >
                      <div className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-bark/10">
                        <div className="h-full rounded-full bg-orchard" style={{ width: `${Math.round((s.xp / s.xpToNext) * 100)}%` }} />
                      </div>
                      <span className="shrink-0 text-xs tabular-nums text-bark/70">
                        {s.xp}/{s.xpToNext} XP
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    );
    const looksTab = (clothes: boolean) => <AvatarTab clothes={clothes} avatar={ownAvatar} items={bag} onSaved={(avatar) => setPlayer((now) => now && { ...now, avatar })} onOffline={goOffline} />;
    return (
      <Tabs
        label="Profile"
        tabs={[
          { name: "Profile", content: mine },
          { name: "Avatar", content: looksTab(false) },
          { name: "Wardrobe", content: looksTab(true) },
        ]}
      />
    );
  }

  return (
    <LibraryContext.Provider value={alone ? openWikiAlone : openWiki}>
    <VisitorContext.Provider value={visitor}>
    <OutfitContext.Provider value={ownAvatar}>
    <AppShell menu={frame} bare={status === "signedOut"} overlay={inMenu ? <Toasts toast={toasts[0] ?? null} onDone={hideToast} /> : undefined}>
      {firsts[0] && inMenu && <FirstFish key={firsts[0]} fish={firsts[0]} onClosed={() => setFirsts((now) => now.slice(1))} />}
      {needEnergy && inMenu && (
        <OutOfEnergy
          need={needEnergy.need}
          stats={player.stats}
          items={bag}
          onStats={(stats) => setPlayer((p) => (p ? { ...p, stats } : p))}
          onItems={showItems}
          onToast={showToast}
          onSleep={openSleep}
          onOffline={goOffline}
          onClosed={() => setNeedEnergy(null)}
        />
      )}
      {inMenu && status === "online" && battle?.status === "active" && page !== "battle" && (
        // docs/design/combat.md: while a battle is on, every page shows the way back to it first.
        <section data-testid="battle-banner" className="mb-3 flex flex-col items-center gap-3 rounded-2xl bg-card p-4 text-center shadow-sm">
          <img src={enemyIcon(`${battle.enemy}-1`)} alt="" width={48} height={48} className="h-20 w-20" />
          <h2 className="font-rounded text-xl font-bold">You're in a battle with {ENEMY_NAMES[battle.enemy]}!</h2>
          <p className="text-bark/80">Finish it before gathering, delving or sleeping.</p>
          <button type="button" onClick={() => go("battle")} className="min-h-11 min-w-11 w-full rounded-xl bg-peach-600 px-6 font-semibold text-white active:bg-peach-500">
            Back to the battle
          </button>
        </section>
      )}
      <div key={screenKey} data-testid="screen" className={`${motionRef.current.cls}${frame?.still ? " flex min-h-0 flex-1 flex-col" : ""}`}>
      {status === "outdated" ? (
        <section className="flex flex-col items-center gap-4 pt-8 text-center">
          <h2 className="text-2xl font-bold">A new version of Peachy Acres is ready.</h2>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="min-h-11 min-w-11 w-full rounded-xl bg-peach-600 px-6 font-semibold text-white active:bg-peach-500"
          >
            Reload
          </button>
        </section>
      ) : status === "offline" ? (
        alone ? (
          <section className={`flex flex-col gap-3${frame?.still ? " min-h-0 flex-1" : ""}`}>{phonePlace(alone, openWikiAlone)}</section>
        ) : offlineMode ? (
          <OfflineScreen
            title="Offline mode is on"
            message="Your farm waits for you."
            button="Go online"
            onRetry={() => {
              setOn("offline", false);
              retry();
            }}
            onOpen={visitor ? setOfflinePlace : undefined}
          />
        ) : (
          <OfflineScreen onRetry={retry} onOpen={visitor ? setOfflinePlace : undefined} />
        )
      ) : status === "slowDown" ? (
        <OfflineScreen
          title="Slow down a little."
          message="Too many requests. Wait a minute and try again."
          onRetry={retry}
        />
      ) : status === "deleted" ? (
        <section className="flex flex-col items-center gap-4 pt-8 text-center">
          <h2 className="text-2xl font-bold">Your farm is gone.</h2>
          <p className="text-stone-700">
            To finish, remove the Peachy Acres passkey from your phone: Settings, Passwords, Peachy Acres.
          </p>
          <button
            type="button"
            onClick={retry}
            className="min-h-11 min-w-11 w-full rounded-xl bg-peach-600 px-6 font-semibold text-white active:bg-peach-500"
          >
            Start over
          </button>
        </section>
      ) : status === "signedOut" ? (
        <SignInScreen onSignedIn={onSignedIn} onOffline={goOffline} />
      ) : status === "picking" ? (
        <FarmerPicker title="Who's playing?" onOffline={goOffline} />
      ) : status === "noCharacter" ? (
        <CharacterScreen onDone={advance} onOffline={goOffline} onBack={canGoBack ? () => setStatus("picking") : undefined} />
      ) : status === "noFarm" ? (
        <FarmScreen onDone={advance} onOffline={goOffline} />
      ) : !menu ? (
        <p role="status" className="pt-8 text-center text-stone-600">
          {STATUS_TEXT[status as "checking" | "online" | "closed"]}
        </p>
      ) : page === "empty-launcher" ? (
        // SHELL-15: where the game opens. SHELL-8: the database is down.
        status === "closed" ? (
          <p role="status" className="pt-10 text-center text-stone-600">
            {STATUS_TEXT.closed}
          </p>
        ) : (
          <TodosScreen
            stats={player!.stats}
            month={player?.date?.month ?? "sprong"}
            day={player?.date?.day}
            items={bag}
            places={([
              { page: "pond", id: POND.picture, name: POND.name },
              { page: "tunnel", id: TUNNEL.picture, name: TUNNEL.name },
              { page: "woodland", id: WOODLAND.picture, name: WOODLAND.name },
              { page: "delving", id: DUNGEON.picture, name: DUNGEON.name },
            ] as const).filter((p) => shows(p.page, beta))}
            fresh={farmRead}
            onStats={(stats) => setPlayer((p) => (p ? { ...p, stats } : p))}
            onItems={showItems}
            onGo={(next) => (next === "sleep" ? openSleep() : jump(next))}
            onToast={showToast}
            onOffline={goOffline}
          />
        )
      ) : status === "closed" ? (
        <p role="status" className="pt-5 text-center text-stone-600">
          {STATUS_TEXT.closed}
        </p>
      ) : (
        <section className={`flex flex-col gap-3${menu?.still ? " min-h-0 flex-1" : ""}`}>
          {page === "sleep" && morning ? (
            <Morning date={morning} plantsDone={plantsDone} onStart={() => jump("empty-launcher")} />
          ) : page === "sleep" ? (
            <section aria-labelledby="sleep-page-title" className="flex flex-col items-center gap-4 rounded-2xl bg-card p-5 text-center shadow-sm">
              <div>
                <h2 id="sleep-page-title" className="font-rounded text-2xl font-bold">Ready for tomorrow?</h2>
                <p className="mt-2 text-bark/80">
                  Your energy and health fill up, and it becomes {hudDate(dateFromDayCount((player?.date?.dayCount ?? 0) + 1))}.
                </p>
              </div>
              {sleepNotes(sleepField).map((note) => (
                <p key={note} data-testid="sleep-note" className="font-semibold text-peach-600">{note}</p>
              ))}
              <button
                type="button"
                aria-label="Sleep"
                onClick={() => void goToSleep()}
                className="min-h-14 w-full rounded-2xl bg-peach-600 px-6 text-lg font-semibold text-white shadow-sm active:bg-peach-500"
              >
                Sleep until morning
              </button>
            </section>
          ) : page === "profile" ? (
            profilePage()
          ) : page === "pond" || page === "tunnel" || page === "woodland" ? (
            <ActivityScreen
              key={page === "pond" ? POND.id : page === "tunnel" ? TUNNEL.id : WOODLAND.id}
              activity={page === "pond" ? fishingAt(POND) : page === "tunnel" ? miningAt(TUNNEL) : foragingAt(WOODLAND)}
              stats={player!.stats}
              items={bag}
              skill={skills?.find((s) => s.skill === (page === "pond" ? "fishing" : page === "tunnel" ? "mining" : "foraging"))}
              stage={page === "pond" ? undefined : stages?.find((s) => s.skill === (page === "tunnel" ? "mining" : "foraging"))} // FISH-1: none at the pond
              pick={page === "pond" ? undefined : stagePicks[page === "tunnel" ? "mining" : "foraging"]}
              month={realMonth}
              onPick={(pick) => setStagePicks((now) => ({ ...now, [page === "tunnel" ? "mining" : "foraging"]: pick }))}
              onItems={showItems}
              onStats={(stats) => setPlayer((p) => (p ? { ...p, stats } : p))}
              onRefresh={() => {
                void getCharacter()
                  .then((c) => c && setPlayer(c))
                  .catch(goOffline);
              }}
              onOffline={goOffline}
              onGo={(next) => (next === "sleep" ? openSleep() : go(next))}
              onBattle={startBattle}
            />
          ) : page === "delving" ? (
            <DelvingScreen
              stats={player!.stats}
              items={bag}
              skill={skills?.find((s) => s.skill === "combat")}
              pick={levelPick}
              onPick={setLevelPick}
              onItems={showItems}
              onStats={(stats) => setPlayer((p) => (p ? { ...p, stats } : p))}
              onBattle={startBattle}
              onGo={go}
              onOffline={goOffline}
            />
          ) : page === "battle" ? (
            battle ? (
              <BattleScreen
                key={battle.id}
                battle={battle}
                opening={opening}
                combat={skills?.find((s) => s.skill === "combat")?.level}
                player={{ ...player!, avatar: ownAvatar }}
                onStats={(stats) => setPlayer((p) => (p ? { ...p, stats } : p))}
                onItems={showItems}
                onDone={afterBattle}
                onOffline={goOffline}
              />
            ) : (
              <p role="status" className="pt-5 text-center text-stone-600">
                No battle right now.
              </p>
            )
          ) : page === "inventory" || page === "sell" ? (
            <BagScreen
              key={page}
              buyer={page === "sell" ? shop : undefined}
              initialItems={bag}
              onOffline={goOffline}
              onItems={showItems}
              stats={player!.stats}
              inBattle={battle?.status === "active"}
              onStats={(stats) => setPlayer((p) => (p ? { ...p, stats } : p))}
              onToast={showToast}
            />
          ) : page === "settings" ? (
            <SettingsScreen names={{ farmer: player!.userName, farm: farm?.name ?? "their farm" }} onFarmers={() => go("farmers")} onDeleted={onDeleted} onOffline={goOffline} />
          ) : page === "farmers" ? (
            <FarmerPicker onOffline={goOffline} onStay={() => go("settings")} />
          ) : page === "updater" ? (
            <UpdaterScreen />
          ) : page === "community" ? (
            <CommunityScreen onItems={showItems} onOffline={goOffline} onToast={showToast} />
          ) : page === "mailbox" ? (
            <MailboxScreen onItems={showItems} onOffline={goOffline} onToast={showToast} />
          ) : page === "calendar" && player!.date ? (
            <CalendarScreen date={player!.date} onOffline={goOffline} />
          ) : page === "news" ? (
            <NewsBoardScreen
              bag={bag}
              energy={player!.stats?.energy.current}
              onStats={(stats) => setPlayer((p) => (p ? { ...p, stats } : p))}
              onItems={showItems}
              onOffline={goOffline}
              onToast={showToast}
              onLibrary={openWiki}
            />
          ) : page === "fishe-dex" ? (
            <FisheDexScreen month={month} onOffline={goOffline} />
          ) : page === "relationships" ? (
            <RelationshipsScreen onOffline={goOffline} />
          ) : page === "gill" || page === "rocky" || page === "petunia" || page === "marnie" || page === "daisy" ? (
              <MerchantScreen
                key={page}
                merchant={SHOPKEEPERS[page]}
                onSell={() => openSell(page)}
                month={player!.date?.month}
                onItems={showItems}
                onOffline={goOffline}
                onToast={showToast}
                // Daisy's animals (docs/design/animals.md, dogs.md), under her own rows.
                more={
                  page === "daisy" && (
                    <>
                      <CowShop onItems={showItems} onOffline={goOffline} onToast={showToast} />
                      <CowShop kind={CHICKENS} onItems={showItems} onOffline={goOffline} onToast={showToast} />
                      <DogShop onItems={showItems} onOffline={goOffline} onToast={showToast} />
                    </>
                  )
                }
              />
          ) : page === "admin" ? (
            <AdminScreen
              onOpen={(p) => {
                setAdminPick(p);
                go("admin-player");
              }}
              onLog={() => go("admin-log")}
            />
          ) : page === "admin-player" && adminPick ? (
            <AdminPlayerScreen key={adminPick.id} id={adminPick.id} />
          ) : page === "admin-log" ? (
            <AdminLogScreen />
          ) : isOfflinePlace(page) ? (
            phonePlace(page, openWiki)
          ) : page === "guilds" ? (
            <GuildsScreen
              gold={gold}
              onOpen={(g) => {
                setGuildPick(g);
                setMemberPick(null);
                go("guild");
              }}
              onItems={showItems}
              onOffline={goOffline}
            />
          ) : page === "guild" && guildPick ? (
            <GuildScreen
              key={guildPick.id}
              guildId={guildPick.id}
              bag={bag}
              openTab={memberPick ? "Members" : undefined}
              onMember={(m) => {
                setMemberPick(m);
                setMemberTank(null);
                go("guild-member");
              }}
              onLeft={() => go("guilds")}
              onItems={showItems}
              onOffline={goOffline}
              onToast={showToast}
            />
          ) : page === "guild-member" && guildPick && memberPick ? (
            <GuildMemberScreen key={memberPick.id} guildId={guildPick.id} memberId={memberPick.id} bag={bag} openTab={memberTank ? "Farm" : undefined} onAquarium={(tank) => { setMemberTank(tank); go("guild-aquarium"); }} onItems={showItems} onToast={showToast} onLeft={() => go("guilds")} onOffline={goOffline} />
          ) : page === "guild-aquarium" && memberTank ? (
            <GuildAquariumScreen tank={memberTank} />
          ) : page === "dogs" ? (
            <DogsScreen
              items={bag}
              stats={player!.stats}
              onStats={(stats) => setPlayer((p) => (p ? { ...p, stats } : p))}
              onItems={showItems}
              onOffline={goOffline}
              onToast={showToast}
              onDaisy={() => go("daisy")}
            />
          ) : page === "lola" ? (
            <LolaScreen onGo={go} me={{ userName: player!.userName, avatar: ownAvatar, armor: ownAvatar.showArmor ? armor : null }} />
          ) : page === "room" ? (
            <RoomScreen farmer={player!.userName} onBack={() => go("lola")} />
          ) : page === "tug-of-war" || page === "dig-site" || page === "chop-chop" ? (
            <MiniGameScreen key={page} game={page} farmer={player!.userName} items={bag} />
          ) : page === "slots" || page === "blackjack" || page === "hay-there" ? (
            (() => {
              const props = {
                gold,
                stats: player!.stats,
                onItems: showItems,
                onStats: (stats: NonNullable<typeof player>["stats"] & object) => setPlayer((p) => (p ? { ...p, stats } : p)),
                onToast: showToast,
                onOffline: goOffline,
              };
              return page === "slots" ? <SlotsScreen {...props} /> : page === "hay-there" ? <HayThereScreen {...props} farmer={player!.userName} /> : <BlackjackScreen {...props} />;
            })()
          ) : page === "walter" ? (
            <CarpenterScreen onSell={() => openSell("walter")} onItems={showItems} onOffline={goOffline} onToast={showToast} />
          ) : page === "brewce" ? (
            <BrewceScreen onSell={() => openSell("brewce")} onItems={showItems} onOffline={goOffline} onToast={showToast} />
          ) : page === "taylor" ? (
            <TaylorScreen onSell={() => openSell("taylor")} onItems={showItems} onOffline={goOffline} onToast={showToast} />
          ) : page === "aquarium" ? (
            <AquariumScreen items={bag} onItems={showItems} onOffline={goOffline} onToast={showToast} onWalter={() => go("walter")} />
          ) : page === "bonfire" ? (
            <BonfireScreen onOffline={goOffline} onWalter={() => go("walter")} />
          ) : page === "workbench" || page === "kitchen" || page === "smelters" || page === "creamery" || page === "alchemy" || page === "magic-table" ? (
            (() => {
              const props = {
                items: bag,
                energy: player!.stats?.energy.current,
                onStats: (stats: NonNullable<typeof player>["stats"] & object) => setPlayer((p) => (p ? { ...p, stats } : p)),
                onItems: showItems,
                onOffline: goOffline,
                onToast: showToast,
                onWalter: () => go(page === "alchemy" || page === "magic-table" ? "brewce" : "walter"),
              };
              if (page === "alchemy") return <AlchemyScreen {...props} />;
              if (page === "magic-table") return <MagicTableScreen {...props} />;
              return page === "workbench" ? <WorkbenchScreen {...props} /> : page === "kitchen" ? <KitchenScreen {...props} /> : page === "creamery" ? <CreameryScreen {...props} /> : <SmeltersScreen {...props} />;
            })()
          ) : page === "barns" ? (
            <ConsolidatedBuildingsScreen
              kind={BARNS}
              stats={player!.stats}
              items={bag}
              onStats={(stats) => setPlayer((p) => (p ? { ...p, stats } : p))}
              onItems={showItems}
              onOffline={goOffline}
              onToast={showToast}
              onWalter={() => go("walter")}
            />
          ) : page === "barn" ? (
            <BarnScreen
              key={barn}
              barn={barn}
              energy={player!.stats?.energy.current}
              onStats={(stats) => setPlayer((p) => (p ? { ...p, stats } : p))}
              onItems={showItems}
              onOffline={goOffline}
              onToast={showToast}
            />
          ) : page === "coops" ? (
            <ConsolidatedBuildingsScreen
              kind={COOPS}
              stats={player!.stats}
              items={bag}
              onStats={(stats) => setPlayer((p) => (p ? { ...p, stats } : p))}
              onItems={showItems}
              onOffline={goOffline}
              onToast={showToast}
              onWalter={() => go("walter")}
            />
          ) : page === "coop" ? (
            <BuildingScreen
              key={`coop-${coop}`}
              energy={player!.stats?.energy.current}
              items={bag}
              kind={COOPS}
              n={coop}
              onStats={(stats) => setPlayer((p) => (p ? { ...p, stats } : p))}
              onItems={showItems}
              onOffline={goOffline}
              onToast={showToast}
            />
          ) : page === "plots" ? (
            <PlotsScreen
              gold={gold}
              items={bag}
              date={player!.date}
              energy={player!.stats?.energy.current}
              farm={farm ?? undefined}
              onStats={(stats) => setPlayer((p) => (p ? { ...p, stats } : p))}
              onItems={showItems}
              onOffline={goOffline}
              onGo={go}
              onToast={showToast}
            />
          ) : page === "plot" ? (
            // docs/design/farming.md's field, one plot at a time (docs/design/farming.md). Re-made after sleeping, so the new day shows.
            <FieldScreen
              key={`${plot}-${player!.date?.dayCount ?? 0}`}
              plot={plot}
              date={player!.date}
              energy={player!.stats?.energy.current}
              farm={farm ?? undefined}
              onStats={(stats) => setPlayer((p) => (p ? { ...p, stats } : p))}
              onOffline={goOffline}
              onGo={go}
              onToast={showToast}
            />
          ) : page === "farm" ? (
            <>
              {farm && <FarmCard farm={farm} onSaved={setFarm} onOffline={goOffline} />}
              <ul aria-label="Farm stats" className="flex flex-col gap-2 rounded-2xl bg-card p-4 shadow-sm">
                {farmStatLines(farmStats, player!.date).map((line) => (
                  <li key={line.id} data-testid={`farm-stat-${line.id}`} className="flex items-center gap-3">
                    <img src={line.icon} alt="" width={32} height={32} className="h-8 w-8 shrink-0 rounded-lg bg-peach-100" />
                    <span className="font-semibold">{line.text}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p role="status" className="pt-5 text-center text-stone-600">
              {STATUS_TEXT.online}
            </p>
          )}
        </section>
      )}
      </div>
      {asleep && <Night onTap={() => wake.current?.()} />}
    </AppShell>
    </OutfitContext.Provider>
    </VisitorContext.Provider>
    </LibraryContext.Provider>
  );
}

/** docs/ux/sleep.md: what the sleep page warns about, from the field (nothing if unread). */
export function sleepNotes(farm: FarmCounts | null): string[] {
  if (!farm) return [];
  const notes: string[] = [];
  if (farm.thirsty > 0) notes.push(`${farm.thirsty} ${farm.thirsty === 1 ? "crop still needs" : "crops still need"} water today.`);
  return notes;
}

/** docs/design/account.md: how many farmers the passkey has; 0 when it can't be read, so nothing is asked. */
const farmerCount = () =>
  getFarmers()
    .then((l) => l.farmers.length)
    .catch(() => 0);

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** docs/design/skills.md: how long a level-up toast keeps other toasts from replacing it. */
export const LEVEL_UP_MS = 2500;

/** How long the night lasts (docs/design/time.md), and with Reduce Motion (rule 6). */
export const NIGHT_MS = 2000;
export const CALM_NIGHT_MS = 600;

/** How deep a menu page is: launcher pages are 0, a plot or a barn 1 (DS-7). */
function depth(page: Page): number {
  const parent = PAGES[page].parent;
  return parent ? depth(parent) + 1 : 0;
}

/** TOWN-1: the town's order in the launcher, then the News Board. */
const TOWN = ["gill", "rocky", "petunia", "marnie", "community", "walter", "brewce", "daisy", "taylor", "lola", "guilds", "library", "news"] as const satisfies readonly Page[];

/** FARMUI-1: what the farm page counts. A missing count wasn't read. */
export interface FarmStats {
  plots?: number;
  barns?: number;
  cows?: number;
  coops?: number;
  chickens?: number;
  dogs?: number;
}

/** FARMUI-1: the farm page's stat lines, leaving out what wasn't read. */
export function farmStatLines(stats: FarmStats, date: GameDate | undefined): { id: string; icon: string; text: string }[] {
  const lines: { id: string; icon: string; text: string }[] = [];
  if (date) lines.push({ id: "day", icon: menuIcon("sleep"), text: `Day ${date.dayCount + 1} on the farm` });
  if (stats.plots !== undefined) lines.push({ id: "plots", icon: fieldIcon("soil"), text: plural(stats.plots, "plot", "plots") });
  if (stats.barns !== undefined && stats.cows !== undefined)
    lines.push({ id: "barns", icon: menuIcon("barns"), text: `${plural(stats.barns, "barn", "barns")} · ${plural(stats.cows, "cow", "cows")}` });
  if (stats.coops !== undefined && stats.chickens !== undefined)
    lines.push({ id: "coops", icon: menuIcon("coops"), text: `${plural(stats.coops, "coop", "coops")} · ${plural(stats.chickens, "chicken", "chickens")}` });
  if (stats.dogs !== undefined) lines.push({ id: "dogs", icon: menuIcon("dogs"), text: plural(stats.dogs, "dog", "dogs") });
  return lines;
}
