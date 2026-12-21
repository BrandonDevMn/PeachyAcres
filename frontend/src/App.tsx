import { useCallback, useEffect, useRef, useState } from "react";
import { balance } from "@shared/balance";
import type { Character, FarmProfile, GameDate } from "@shared/types";
import { CHARACTER_LEVEL_EVENT, getDogs, InBattleError, SKILL_EVENT, getSkills, sessionIsAdmin, getBarns, getCoops, getBattle, getMail, getPlots, OUTDATED_EVENT, RATE_LIMITED_EVENT, sleep, getCharacter, getFarm, getHealth, getInventory, getSession, prefetchInventory } from "./api";
import type { AdminPlayer, Battle, SkillGain, SkillView } from "@shared/types";
import { SKILL_NAME, skillIcon } from "./skills";
import type { InventoryItem } from "@shared/items";
import { type FarmCounts, farmSubtitle, goldOf, plotStatus, totalOf } from "./home";
import { preloadIcons } from "./pwa/preload";
import LoadingScreen from "./components/LoadingScreen";
import { BACK_TO, PAGES, barnMenu, coopMenu, farmMenu, plotMenu, pondMenu, tunnelMenu, woodlandMenu, type Page } from "./menus";
import { pondFor } from "@shared/ponds";
import { characterIcon, enemyIcon, farmIcon, fieldIcon, itemIcon, menuIcon, personIcon } from "./icons";
import ShareButton from "./components/ShareButton";
import ActivityScreen from "./components/ActivityScreen";
import BattleScreen, { ENEMY_NAMES } from "./components/BattleScreen";
import MerchantScreen, { forgetShops } from "./components/MerchantScreen";
import { NewsBoardScreen } from "./components/NewsBoardScreen";
import CommunityScreen from "./components/CommunityScreen";
import MailboxScreen from "./components/MailboxScreen";
import { BONNIE } from "./community";
import FieldScreen, { FarmBanner, forgetField } from "./components/FieldScreen";
import PlotsScreen from "./components/PlotsScreen";
import TownGrid from "./components/TownGrid";
import FarmEditSheet from "./components/FarmEditSheet";
import CowShop, { CHICKENS } from "./components/CowShop";
import { AdminLogScreen, AdminPlayerScreen, AdminScreen } from "./components/AdminScreens";
import CarpenterScreen from "./components/CarpenterScreen";
import { BarnScreen, BarnsScreen, BuildingScreen, BuildingsScreen, COOPS } from "./components/BarnsScreen";
import { WALTER_SAYS } from "./carpenter";
import { LOLA } from "./casino";
import { BlackjackScreen, LolaScreen, SlotsScreen } from "./components/CasinoScreens";
import { DogShop, DogsScreen } from "./components/DogScreens";
import { dogsMenuIcon } from "./dogs";
import type { DogCoat } from "@shared/types";
import { fishingAt, foragingAt, miningAt } from "./activities";
import { GILL_MCREEL, MARNIE_MCKEEPSAKE, PETUNIA_MCSPROUT, ROCKY_MCPEBBLE, TIMBER_MCSTUMP, DAISY_MCMOO } from "./merchants";
import { woodlandFor } from "@shared/woodlands";
import { tunnelFor } from "@shared/tunnels";
import ConfirmDialog from "./components/ConfirmDialog";
import Toasts, { type Toast } from "./components/Toasts";
import { Morning, Night } from "./components/SleepNight";
import { dateFromDayCount, hudDate } from "./calendar";
import MenuItemRow from "./components/MenuItemRow";
import CharacterScreen from "./components/CharacterScreen";
import FarmScreen from "./components/FarmScreen";
import InfoScreen from "./components/InfoScreen";
import InventoryGrid from "./components/InventoryGrid";
import ProfileScreen from "./components/ProfileScreen";
import SettingsScreen from "./components/SettingsScreen";
import AppShell, { type MenuBar, type NavItem } from "./components/AppShell";
import InstallGate from "./components/InstallGate";
import OfflineScreen from "./components/OfflineScreen";
import RotatePrompt from "./components/RotatePrompt";
import SignInScreen from "./components/SignInScreen";
import UpdateBanner from "./components/UpdateBanner";
import { useMediaQuery } from "./hooks/useMediaQuery";
import { PHONE_QUERY, isStandalone, shouldShowInstallGate } from "./pwa/install";
import { useServiceWorkerUpdate } from "./pwa/useServiceWorkerUpdate";

type Status =
  | "checking"
  | "signedOut"
  | "noCharacter"
  | "noFarm"
  | "online"
  | "closed"
  | "offline"
  | "deleted"
  | "outdated"
  | "slowDown";

const STATUS_TEXT: Record<Exclude<Status, "offline" | "signedOut" | "noCharacter" | "noFarm" | "deleted" | "outdated" | "slowDown">, string> = {
  checking: "Checking the farm gate...",
  online: "Coming soon",
  closed: "The farm is closed. Try again soon.",
};

export default function App() {
  const isPhone = useMediaQuery(PHONE_QUERY);
  const applyUpdate = useServiceWorkerUpdate();
  const gated = shouldShowInstallGate({
    isPhone,
    standalone: isStandalone(),
    hostname: window.location.hostname,
  });

  return (
    <>
      <RotatePrompt />
      {gated ? <InstallGate /> : <Game applyUpdate={applyUpdate} />}
    </>
  );
}

// The game only mounts once the gate is out of the way, so a gated phone asks the server nothing.
function Game({ applyUpdate }: { applyUpdate: (() => void) | null }) {
  const [status, setStatus] = useState<Status>("checking");
  const [attempt, setAttempt] = useState(0);
  const [player, setPlayer] = useState<Character | null>(null);
  const [farm, setFarm] = useState<FarmProfile | null>(null);
  // docs/design/time.md: sleeping at the farm. confirm (the sheet), night (the cover), morning (new date).
  const [sleepStep, setSleepStep] = useState<null | "confirm" | "night" | GameDate>(null);
  // docs/ux/sleep.md: the farm as the sleep sheet opens, for its warnings (every plot, docs/design/farming.md).
  const [sleepField, setSleepField] = useState<FarmCounts | null>(null);
  const askToSleep = () => {
    setSleepField(null);
    setSleepStep("confirm");
    getPlots()
      .then((p) => setSleepField(Array.isArray(p?.plots) ? totalOf(p.plots) : null))
      .catch(() => {});
  };
  // docs/design/farming.md: the plot page that's open.
  const [plot, setPlot] = useState(1);
  // docs/design/animals.md: the barn page that's open, and how many barns (the Barns row shows from the first).
  const [barn, setBarn] = useState(1);
  const [barnCount, setBarnCount] = useState(0);
  // docs/design/animals.md: the same for coops.
  const [coop, setCoop] = useState(1);
  const [coopCount, setCoopCount] = useState(0);
  // docs/design/dogs.md: dog beds and how many dogs are ready, for the farm's Dogs row.
  const [dogBeds, setDogBeds] = useState<{ beds: number; dogs: number; ready: number; coat?: DogCoat }>({ beds: 0, dogs: 0, ready: 0 });
  // docs/design/admin.md: admins see the Admin panel; the player it has open.
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminPick, setAdminPick] = useState<AdminPlayer | null>(null);
  // docs/design/player.md: the farm's editor, from the banner.
  const [editingFarm, setEditingFarm] = useState(false);
  // docs/ux/app-shell.md: one page at a time; Back goes to its parent.
  const [page, setPage] = useState<Page>("crossroads");
  // Which way the last menu change went: iOS-style slides (DS-7), a crossfade for
  // Home and the ☰ menu (SHELL-9).
  const [direction, setDirection] = useState<"push" | "pop" | "fade">("push");
  // docs/ux/design-system.md: Gold for the HUD, and the field and backpack for the Crossroads.
  const [gold, setGold] = useState<number | null>(null);
  const [home, setHome] = useState<{ farm: FarmCounts; items: InventoryItem[] } | null>(null);
  // docs/design/farming.md: every plot added up, for the Farm page's Plots row.
  const [farmCounts, setFarmCounts] = useState<FarmCounts | null>(null);
  // The Bag as last read (bug 2026-12-19: pages open with it at once, then refresh).
  const [bag, setBag] = useState<InventoryItem[] | null>(null);
  const showItems = useCallback((items: InventoryItem[]) => {
    setGold(goldOf(items));
    setBag(items);
  }, []);
  // DS-11: one toast at a time; a new one replaces the last. docs/design/skills.md: a level-up
  // stays up over the find that comes with it.
  const [toast, setToast] = useState<(Toast & { id: number }) | null>(null);
  const levelUpUntil = useRef(0);
  const showToast = useCallback((t: Toast) => {
    if (Date.now() < levelUpUntil.current) return;
    setToast((now) => ({ ...t, id: (now?.id ?? 0) + 1 }));
  }, []);
  // docs/design/player.md: re-read the character (level, maximums, progress); a failed read changes nothing.
  const playerIcon = useRef("farmer");
  playerIcon.current = player?.iconId ?? "farmer";
  const refreshCharacter = () => {
    void getCharacter()
      .then((c) => c && setPlayer(c))
      .catch(() => {});
  };
  // docs/design/skills.md: the player's skills, read when the game opens and on the You page, and kept up by
  // every action's answer (SKILL_EVENT).
  const [skills, setSkills] = useState<SkillView[] | null>(null);
  useEffect(() => {
    const onSkill = (e: Event) => {
      const gain = (e as CustomEvent<SkillGain>).detail;
      const { leveledUp, ...view } = gain;
      setSkills((now) => (now ? now.map((s) => (s.skill === view.skill ? view : s)) : now));
      if (leveledUp) {
        levelUpUntil.current = 0;
        showToast({ icon: skillIcon(view.skill), text: `${SKILL_NAME[view.skill]} level ${view.level}!` });
        levelUpUntil.current = Date.now() + LEVEL_UP_MS;
        refreshCharacter(); // docs/design/player.md: the way to the next character level
      }
    };
    // docs/design/player.md: a character level-up wins over the skill's toast, and the new maximums show.
    const onLevel = (e: Event) => {
      const level = (e as CustomEvent<number>).detail;
      levelUpUntil.current = 0;
      showToast({ icon: characterIcon(playerIcon.current), text: `You reached level ${level}! +${balance.player.energyPerLevel} energy, +${balance.player.healthPerLevel} health` });
      levelUpUntil.current = Date.now() + LEVEL_UP_MS;
      refreshCharacter();
    };
    window.addEventListener(SKILL_EVENT, onSkill);
    window.addEventListener(CHARACTER_LEVEL_EVENT, onLevel);
    return () => {
      window.removeEventListener(SKILL_EVENT, onSkill);
      window.removeEventListener(CHARACTER_LEVEL_EVENT, onLevel);
    };
  }, [showToast]);
  const hideToast = useCallback(() => setToast(null), []);
  // docs/design/combat.md: the battle going on, if any. Read when the game opens, so a reload resumes it.
  const [battle, setBattle] = useState<Battle | null>(null);
  useEffect(() => {
    if (status !== "online") return;
    getBattle()
      .then((b) => setBattle(b))
      .catch(() => {});
  }, [status]);
  // docs/design/community.md: how many letters wait in the Mailbox, for the Farm tab's badge. Read when the
  // game opens and on the Crossroads and farm; a failed read just leaves the badge as it was.
  const [mailCount, setMailCount] = useState(0);
  const goOffline = useCallback(
    () => setStatus((now) => (now === "outdated" || now === "slowDown" ? now : "offline")),
    [],
  );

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
    let cancelled = false;
    // Signed in (docs/design/account.md), then a character (docs/design/player.md), then the farm set up (docs/design/player.md), then
    // the farm's health.
    getSession()
      .then(async (session) => {
        if (session === "signedOut") return "signedOut" as const;
        if (!cancelled) setIsAdmin(sessionIsAdmin()); // docs/design/admin.md
        const character = await getCharacter();
        if (!character) return "noCharacter" as const;
        if (!cancelled) setPlayer(character);
        const farmProfile = await getFarm();
        if (!farmProfile) return "noFarm" as const;
        if (!cancelled) setFarm(farmProfile);
        const h = await getHealth();
        return h.db ? ("online" as const) : ("closed" as const);
      })
      .then((next) => !cancelled && setStatus(next))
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

  // Moving on after sign-in or a setup step (DS-16): the current screen stays, its
  // button busy, until the next one is ready. No loading screen in between.
  const advance = () => setAttempt((n) => n + 1);

  // Going to another menu page slides the way iOS does: deeper from the right, back from the left.
  // Home and the ☰ menu jump there with a crossfade (SHELL-9).
  const go = (next: Page, jump = false) => {
    setDirection(jump ? "fade" : depth(next) > depth(page) ? "push" : "pop");
    if (next === "inventory") prefetchInventory(); // DS-16: the backpack opens filled
    setPage(next);
  };
  const jump = (next: Page) => go(next, true);

  // docs/ux/design-system.md: the Crossroads reads the field and the backpack each time it shows. They only
  // decorate the page, so a failed read leaves them out instead of going offline.
  useEffect(() => {
    if (status !== "online" || page !== "crossroads") return;
    let cancelled = false;
    Promise.all([getPlots(), getInventory()])
      .then(([plots, items]) => {
        if (cancelled || !Array.isArray(plots?.plots) || !Array.isArray(items)) return;
        setHome({ farm: totalOf(plots.plots), items });
        setFarmCounts(totalOf(plots.plots)); // the farm page opens with it (bug 2026-12-19)
        showItems(items);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [status, page, showItems]);

  // docs/design/skills.md: the skills, when the game opens and each time the You page shows (a failed read
  // leaves them as they were).
  useEffect(() => {
    if (status !== "online" || (page !== "crossroads" && page !== "player" && skills)) return;
    getSkills()
      .then((list) => Array.isArray(list) && setSkills(list))
      .catch(() => {});
  }, [status, page]);

  // docs/design/farming.md: the Farm page's Plots row counts every plot; a failed read leaves it plain.
  // docs/design/animals.md: the Barns row shows once there is a barn. Read on the Crossroads too, so the farm
  // opens complete (bug 2026-12-19).
  useEffect(() => {
    if (status !== "online" || (page !== "farm" && page !== "crossroads")) return;
    // The Crossroads reads the plots with the backpack (above); the farm reads them here.
    if (page === "farm")
      getPlots()
        .then((p) => setFarmCounts(Array.isArray(p?.plots) ? totalOf(p.plots) : null))
        .catch(() => {});
    getBarns()
      .then((b) => setBarnCount(Array.isArray(b?.barns) ? b.barns.length : 0))
      .catch(() => {});
    getCoops()
      .then((c) => setCoopCount(Array.isArray(c?.coops) ? c.coops.length : 0))
      .catch(() => {});
    getDogs()
      .then((d) => {
        if (!Array.isArray(d?.beds)) return;
        const dogs = d.beds.flatMap((b) => (b.dog ? [b.dog] : []));
        setDogBeds({ beds: d.beds.length, dogs: dogs.length, ready: dogs.filter((x) => !x.wentToday).length, coat: dogs[0]?.coat });
      })
      .catch(() => {});
  }, [status, page]);

  useEffect(() => {
    if (status !== "online" || (page !== "crossroads" && page !== "farm")) return;
    getMail()
      .then((m) => setMailCount(m.letters.length))
      .catch(() => {});
  }, [status, page]);

  // docs/design/time.md: the night lasts about 2 seconds (longer only if the server is slow).
  // docs/ux/sleep.md: a tap on the night ends its wait (the server's answer is still awaited).
  const wake = useRef<(() => void) | null>(null);
  const goToSleep = async () => {
    setSleepStep("night");
    const calm = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    try {
      const night = new Promise<void>((r) => {
        wake.current = r;
        window.setTimeout(r, calm ? CALM_NIGHT_MS : NIGHT_MS);
      });
      const [woke] = await Promise.all([sleep(), night]);
      setPlayer((p) => (p ? { ...p, stats: woke.stats, date: woke.date } : p));
      setSleepStep(woke.date);
    } catch (e) {
      setSleepStep(null);
      if (e instanceof InBattleError) {
        // docs/design/combat.md: finish the battle first; the banner leads back to it.
        void getBattle().then(setBattle).catch(goOffline);
        return;
      }
      goOffline();
    }
  };

  /** docs/design/combat.md: where Continue goes. Losing sends you home. */
  const afterBattle = (b: Battle) => {
    setBattle(null);
    go(b.status === "lost" ? "farm" : b.enemy === "rattlebones" ? "tunnel" : b.enemy === "pond-serpent" ? "pond" : "woodland");
  };

  // After "Delete everything" (docs/design/account.md): forget the player and start from the top later.
  const onDeleted = () => {
    setPlayer(null);
    setFarm(null);
    setPage("crossroads");
    setGold(null);
    setHome(null);
    forgetField(); // docs/ux/design-system.md
    forgetShops();
    setStatus("deleted");
  };


  // docs/ux/app-shell.md: the ☰ menu's rows.
  const navItems = (): NavItem[] => [
    { id: "home", label: "Home", iconSrc: menuIcon("crossroads"), onClick: () => jump("crossroads") },
    { id: "farm", label: "Your farm", iconSrc: farmIcon(farm?.iconId ?? "cottage"), onClick: () => jump("farm") },
    { id: "peachyville", label: "Peachyville", iconSrc: menuIcon("peachyville"), onClick: () => jump("peachyville") },
    { id: "fishing", label: "Go fishing", iconSrc: menuIcon("fishing"), onClick: () => jump("pond") },
    { id: "mining", label: "Go mining", iconSrc: menuIcon("mining"), onClick: () => jump("tunnel") },
    { id: "woods", label: "The Woods", iconSrc: menuIcon("foraging"), onClick: () => jump("woodland") },
    { id: "bag", label: "Bag", iconSrc: menuIcon("inventory"), onClick: () => jump("inventory") },
    { id: "mailbox", label: "Mailbox", iconSrc: menuIcon("mailbox"), badge: mailCount, onClick: () => jump("mailbox") },
    { id: "you", label: "You", iconSrc: characterIcon(player?.iconId ?? "farmer"), onClick: () => jump("player") },
    { id: "settings", label: "Settings", iconSrc: menuIcon("settings"), onClick: () => jump("settings") },
    ...(isAdmin ? [{ id: "admin", label: "Admin", iconSrc: menuIcon("admin"), onClick: () => jump("admin") }] : []), // docs/design/admin.md: its own icon
  ];

  // Menu screens get the menu top bar (docs/ux/app-shell.md). Each page's icon, pop-up text and back row come
  // from PAGES in menus.ts (specs 006 to 008).
  const inMenu = (status === "online" || status === "closed") && player;
  // docs/design/gathering.md: the open pond is the one for the player's month (Sprong until time moves).
  const pond = pondFor(player?.date?.month ?? "sprong");
  const tunnel = tunnelFor(player?.date?.month ?? "sprong"); // docs/design/gathering.md, the same way
  const woodland = woodlandFor(player?.date?.month ?? "sprong"); // docs/design/gathering.md, the same way
  const config =
    page === "farm" && farm
      ? farmMenu({ name: farm.name, iconSrc: farmIcon(farm.iconId) })
      : page === "plot"
        ? plotMenu(plot)
      : page === "barn"
        ? barnMenu(barn)
      : page === "coop"
        ? coopMenu(coop)
      : page === "admin-player" && adminPick
        ? { ...PAGES["admin-player"], info: { ...PAGES["admin-player"].info, name: adminPick.userName ?? "Player" } }
      : page === "pond"
        ? pondMenu(pond)
        : page === "tunnel"
          ? tunnelMenu(tunnel)
          : page === "woodland"
            ? woodlandMenu(woodland)
            : PAGES[page];
  const back = config.parent && BACK_TO[config.parent];
  const menu: MenuBar | undefined = inMenu
    ? {
        name: page === "player" ? player.userName : config.info.name,
        info: { title: config.info.name, text: config.info.info, label: config.info.aboutLabel },
        player,
        gold,
        back: config.parent && back ? { ariaLabel: back.ariaLabel, onClick: () => go(config.parent!) } : undefined,
        // docs/ux/app-shell.md: the ☰ menu on the Crossroads.
        nav: page === "crossroads" ? navItems() : undefined,
        // Rule 2: Home and Bag, except in a battle.
        footer: page === "battle" ? undefined : { onHome: () => jump("crossroads"), onBag: () => jump("inventory") },
        scrollKey: page,
      }
    : undefined;
  const month = player?.date?.month ?? "sprong";

  // Each screen gets its entrance (DS-7): menu to menu slides by direction, anything
  // else (setup steps, first arrival at the Crossroads) rises in gently. Decided once per screen,
  // so later re-renders never restart the animation.
  const screenKey = inMenu ? `menu-${page}` : status;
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

  return (
    <AppShell menu={menu} bare={status === "signedOut"} overlay={inMenu ? <Toasts toast={toast} onDone={hideToast} /> : undefined}>
      {applyUpdate && <UpdateBanner onReload={applyUpdate} />}
      {inMenu && status === "online" && battle?.status === "active" && page !== "battle" && (
        // docs/design/combat.md: while a battle is on, every page shows the way back to it first.
        <section data-testid="battle-banner" className="mb-3 flex flex-col items-center gap-3 rounded-2xl bg-card p-4 text-center shadow-sm">
          <img src={enemyIcon(`${battle.enemy}-1`)} alt="" width={48} height={48} className="h-20 w-20" />
          <h2 className="font-rounded text-xl font-bold">You're in a battle with {ENEMY_NAMES[battle.enemy]}!</h2>
          <p className="text-bark/80">Finish it before gathering or sleeping.</p>
          <button type="button" onClick={() => go("battle")} className="min-h-11 min-w-11 w-full rounded-xl bg-peach-600 px-6 font-semibold text-white active:bg-peach-500">
            Back to the battle
          </button>
        </section>
      )}
      <div key={screenKey} data-testid="screen" className={motionRef.current.cls}>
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
        <OfflineScreen onRetry={retry} />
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
        <SignInScreen onSignedIn={advance} onOffline={goOffline} />
      ) : status === "noCharacter" ? (
        <CharacterScreen onDone={advance} onOffline={goOffline} />
      ) : status === "noFarm" ? (
        <FarmScreen onDone={advance} onOffline={goOffline} />
      ) : !menu ? (
        <p role="status" className="pt-8 text-center text-stone-600">
          {STATUS_TEXT[status as "checking" | "online" | "closed"]}
        </p>
      ) : status === "closed" ? (
        <p role="status" className="pt-5 text-center text-stone-600">
          {STATUS_TEXT.closed}
        </p>
      ) : page === "crossroads" ? (
        // docs/ux/app-shell.md: the places, one row each, with their status.
        <ul aria-label="Paths" className="flex flex-col gap-2">
          {farm && (
            <li>
              <MenuItemRow
                iconSrc={farmIcon(farm.iconId)}
                name="Your farm"
                label={`Go to ${farm.name}`}
                description={home ? farmSubtitle(home.farm, month) : farm.name}
                badge={mailCount}
                badgeLabel={mailCount === 1 ? "1 new letter" : `${mailCount} new letters`}
                onClick={() => go("farm")}
              />
            </li>
          )}
          <li>
            <MenuItemRow iconSrc={menuIcon("peachyville")} name="Peachyville" label="Go to Peachyville" description="Visit the shops" onClick={() => go("peachyville")} />
          </li>
          <li>
            <MenuItemRow iconSrc={menuIcon("fishing")} name="Go fishing" label="Go fishing" description={pond.name} onClick={() => go("pond")} />
          </li>
          <li>
            <MenuItemRow iconSrc={menuIcon("mining")} name="Go mining" label="Go mining" description={tunnel.name} onClick={() => go("tunnel")} />
          </li>
          <li>
            <MenuItemRow iconSrc={menuIcon("foraging")} name="The Woods" label="Go to The Woods" description={woodland.name} onClick={() => go("woodland")} />
          </li>
        </ul>
      ) : (
        <section className="flex flex-col gap-3">
          {page === "player" ? (
            <>
              {/* docs/ux/town-screens.md: the character card. */}
              <div data-testid="character-card" className="flex items-center gap-4 rounded-2xl bg-card p-4 shadow-sm">
                <img src={characterIcon(player!.iconId)} alt="" width={96} height={96} className="h-24 w-24 shrink-0 rounded-2xl bg-peach-100" />
                <div className="min-w-0 flex flex-col gap-1">
                  <p className="truncate font-rounded text-xl font-bold">{player!.userName}</p>
                  {farm && (
                    <p className="flex min-w-0 items-center gap-1.5 text-sm">
                      <img src={farmIcon(farm.iconId)} alt="" width={24} height={24} className="h-6 w-6 shrink-0 rounded bg-peach-100" />
                      <span className="truncate">{farm.name}</span>
                    </p>
                  )}
                  {player!.date && <p className="text-sm text-bark/70">Day {player!.date.dayCount + 1} on the farm</p>}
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
                </div>
              </div>
              {skills && (
                // docs/design/skills.md: each skill's level, XP and chance.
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
                            <span className="tabular-nums text-bark/70">{s.chance}%</span>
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
              <ul aria-label="Your things" className="flex flex-col gap-3">
                <li>
                  <MenuItemRow
                    iconSrc={menuIcon("profile")}
                    name="Profile"
                    description="Your name and picture"
                    onClick={() => go("profile")}
                  />
                </li>
                <li>
                  <MenuItemRow
                    iconSrc={menuIcon("settings")}
                    name="Settings"
                    description="Game options"
                    onClick={() => go("settings")}
                  />
                </li>
                {/* docs/design/admin.md: admins only, at the bottom. */}
                {isAdmin && (
                  <li>
                    <MenuItemRow iconSrc={menuIcon("admin")} name="Admin" description="Players and their items" onClick={() => go("admin")} />
                  </li>
                )}
              </ul>
              <p className="pt-1 text-center text-sm text-stone-600">More coming soon.</p>
              <ShareButton />
            </>
          ) : page === "pond" || page === "tunnel" || page === "woodland" ? (
            <ActivityScreen
              key={page === "pond" ? pond.id : page === "tunnel" ? tunnel.id : woodland.id}
              activity={page === "pond" ? fishingAt(pond) : page === "tunnel" ? miningAt(tunnel) : foragingAt(woodland)}
              stats={player!.stats}
              items={bag}
              skill={skills?.find((s) => s.skill === (page === "pond" ? "fishing" : page === "tunnel" ? "mining" : "foraging"))}
              onItems={showItems}
              onStats={(stats) => setPlayer((p) => (p ? { ...p, stats } : p))}
              onRefresh={() => {
                void getCharacter()
                  .then((c) => c && setPlayer(c))
                  .catch(goOffline);
              }}
              onOffline={goOffline}
              onGo={go}
              onToast={showToast}
              onBattle={(b) => {
                setBattle(b);
                go("battle");
              }}
            />
          ) : page === "battle" ? (
            battle ? (
              <BattleScreen
                key={battle.id}
                battle={battle}
                player={player!}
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
          ) : page === "inventory" ? (
            <InventoryGrid initialItems={bag} onOffline={goOffline} onItems={showItems} onGo={go} />
          ) : page === "profile" ? (
            <ProfileScreen player={player!} onSaved={setPlayer} onOffline={goOffline} />
          ) : page === "settings" ? (
            <SettingsScreen onInfo={() => go("info")} onDeleted={onDeleted} onOffline={goOffline} />
          ) : page === "info" ? (
            <InfoScreen />
          ) : page === "peachyville" ? (
            // docs/ux/town-screens.md: the town as a grid, in the town's order.
            <TownGrid
              onGo={go}
              places={[
                { icon: personIcon("gill"), name: "Gill McReel", line: "Buys anything with fins", to: "gill" },
                { icon: personIcon("rocky"), name: "Rocky McPebble", line: "Buys stone and jewels", to: "rocky" },
                { icon: personIcon("petunia"), name: "Petunia McSprout", line: "Sells seeds, buys crops", to: "petunia" },
                { icon: personIcon("timber"), name: "Timber McStump", line: "Buys wood and woodland finds", to: "timber" },
                { icon: personIcon("marnie"), name: "Marnie McKeepsake", line: "Buys battle keepsakes", to: "marnie" },
                { icon: personIcon("bonnie"), name: BONNIE.name, line: BONNIE.menuLine, to: "community" },
                { icon: personIcon("walter"), name: WALTER_SAYS.name, line: WALTER_SAYS.menuLine, to: "walter" },
                { icon: personIcon("daisy"), name: DAISY_MCMOO.name, line: DAISY_MCMOO.tagline, to: "daisy" },
                { icon: personIcon("lola"), name: LOLA.name, line: LOLA.menuLine, to: "lola" }, // docs/design/casino.md
                { icon: menuIcon("news-board"), name: "News Board", line: "This month's blessing", to: "news" },
              ]}
            />
          ) : page === "community" ? (
            <CommunityScreen onItems={showItems} onOffline={goOffline} onToast={showToast} />
          ) : page === "mailbox" ? (
            <MailboxScreen onItems={showItems} onLetters={setMailCount} onOffline={goOffline} onToast={showToast} />
          ) : page === "news" ? (
            <NewsBoardScreen onOffline={goOffline} />
          ) : page === "gill" || page === "rocky" || page === "petunia" || page === "timber" || page === "marnie" || page === "daisy" ? (
            <>
              <MerchantScreen
                key={page}
                merchant={{ gill: GILL_MCREEL, rocky: ROCKY_MCPEBBLE, petunia: PETUNIA_MCSPROUT, timber: TIMBER_MCSTUMP, marnie: MARNIE_MCKEEPSAKE, daisy: DAISY_MCMOO }[page]}
                month={player!.date?.month}
                onItems={showItems}
                onOffline={goOffline}
                onToast={showToast}
              />
              {/* docs/design/animals.md: Daisy's cows, under her shop. */}
              {page === "daisy" && (
                <>
                  <CowShop onItems={showItems} onOffline={goOffline} onToast={showToast} />
                  {/* docs/design/animals.md: chickens. */}
                  <CowShop kind={CHICKENS} onItems={showItems} onOffline={goOffline} onToast={showToast} />
                  {/* docs/design/dogs.md: Cavaliers. */}
                  <DogShop onItems={showItems} onOffline={goOffline} onToast={showToast} />
                </>
              )}
            </>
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
          ) : page === "dogs" ? (
            <DogsScreen
              stats={player!.stats}
              onStats={(stats) => setPlayer((p) => (p ? { ...p, stats } : p))}
              onItems={showItems}
              onOffline={goOffline}
              onToast={showToast}
            />
          ) : page === "lola" ? (
            <LolaScreen onGo={go} />
          ) : page === "slots" || page === "blackjack" ? (
            (() => {
              const props = {
                gold,
                stats: player!.stats,
                onItems: showItems,
                onStats: (stats: NonNullable<typeof player>["stats"] & object) => setPlayer((p) => (p ? { ...p, stats } : p)),
                onToast: showToast,
                onOffline: goOffline,
              };
              return page === "slots" ? <SlotsScreen {...props} /> : <BlackjackScreen {...props} />;
            })()
          ) : page === "walter" ? (
            <CarpenterScreen onItems={showItems} onOffline={goOffline} onToast={showToast} />
          ) : page === "barns" ? (
            <BarnsScreen
              onOpen={(n) => {
                setBarn(n);
                go("barn");
              }}
              onOffline={goOffline}
            />
          ) : page === "barn" ? (
            <BarnScreen
              key={barn}
              barn={barn}
              chance={skills?.find((s) => s.skill === "ranching")?.chance}
              onStats={(stats) => setPlayer((p) => (p ? { ...p, stats } : p))}
              onItems={showItems}
              onOffline={goOffline}
              onToast={showToast}
            />
          ) : page === "coops" ? (
            <BuildingsScreen
              kind={COOPS}
              onOpen={(n) => {
                setCoop(n);
                go("coop");
              }}
              onOffline={goOffline}
            />
          ) : page === "coop" ? (
            <BuildingScreen
              key={`coop-${coop}`}
              kind={COOPS}
              n={coop}
              chance={skills?.find((s) => s.skill === "ranching")?.chance}
              onStats={(stats) => setPlayer((p) => (p ? { ...p, stats } : p))}
              onItems={showItems}
              onOffline={goOffline}
              onToast={showToast}
            />
          ) : page === "plots" ? (
            <PlotsScreen
              gold={gold}
              onOpen={(n) => {
                setPlot(n);
                go("plot");
              }}
              onItems={showItems}
              onOffline={goOffline}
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
              {/* docs/design/farming.md: the banner, then Plots, Sleep and the Mailbox. */}
              <FarmBanner farm={farm ?? undefined} month={player!.date?.month ?? "sprong"} onEdit={farm ? () => setEditingFarm(true) : undefined} />
              {editingFarm && farm && <FarmEditSheet farm={farm} onSaved={setFarm} onClosed={() => setEditingFarm(false)} onOffline={goOffline} />}
              <ul aria-label="Farm" className="flex flex-col gap-3">
                <li>
                  <MenuItemRow
                    iconSrc={fieldIcon("soil")}
                    name="Plots"
                    description={farmCounts ? plotStatus(farmCounts) : "Your fields"}
                    onClick={() => go("plots")}
                  />
                </li>
                {/* docs/design/animals.md: Barns, once there is one. */}
                {barnCount > 0 && (
                  <li>
                    <MenuItemRow
                      iconSrc={menuIcon("barns")}
                      name="Barns"
                      description={barnCount === 1 ? "1 barn" : `${barnCount} barns`}
                      onClick={() => go("barns")}
                    />
                  </li>
                )}
                {/* docs/design/animals.md: Coops, once there is one. */}
                {coopCount > 0 && (
                  <li>
                    <MenuItemRow
                      iconSrc={menuIcon("coops")}
                      name="Coops"
                      description={coopCount === 1 ? "1 coop" : `${coopCount} coops`}
                      onClick={() => go("coops")}
                    />
                  </li>
                )}
                {/* docs/design/dogs.md: Dogs, once there is a bed. */}
                {dogBeds.beds > 0 && (
                  <li>
                    <MenuItemRow
                      iconSrc={dogsMenuIcon(dogBeds.coat)}
                      name="Dogs"
                      description={dogBeds.dogs === 0 ? "No dogs yet" : dogBeds.ready > 0 ? `${dogBeds.ready} ready for an adventure` : "Everyone's been out today"}
                      onClick={() => go("dogs")}
                    />
                  </li>
                )}
                <li>
                  <MenuItemRow
                    iconSrc={menuIcon("sleep")}
                    name="Sleep"
                    description="Rest until tomorrow"
                    onClick={askToSleep}
                  />
                </li>
                {/* docs/design/community.md: the Mailbox, with how many letters wait. */}
                <li>
                  <MenuItemRow
                    iconSrc={menuIcon("mailbox")}
                    name="Mailbox"
                    description={mailCount === 0 ? "No new letters" : mailCount === 1 ? "1 new letter" : `${mailCount} new letters`}
                    onClick={() => go("mailbox")}
                  />
                </li>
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
      {sleepStep === "confirm" && (
        <ConfirmDialog
          tone="normal"
          title="Sleep until tomorrow?"
          text={`Your energy and health fill up, and it becomes ${hudDate(dateFromDayCount((player?.date?.dayCount ?? 0) + 1))}.`}
          notes={sleepNotes(sleepField, player?.date)}
          confirmLabel="Sleep"
          cancelLabel="Not now"
          onConfirm={() => void goToSleep()}
          onCancel={() => setSleepStep(null)}
        />
      )}
      {sleepStep === "night" && <Night onTap={() => wake.current?.()} />}
      {sleepStep !== null && typeof sleepStep === "object" && <Morning date={sleepStep} onStart={() => setSleepStep(null)} />}
    </AppShell>
  );
}

/** docs/ux/sleep.md: what the sleep sheet warns about, from the field (nothing if unread). */
export function sleepNotes(farm: FarmCounts | null, date: GameDate | undefined): string[] {
  if (!farm) return [];
  const notes: string[] = [];
  if (farm.thirsty > 0) notes.push(`${farm.thirsty} ${farm.thirsty === 1 ? "crop still needs" : "crops still need"} water today.`);
  if (date?.day === 30 && farm.growing > 0) notes.push("Tomorrow is a new season. Crops that aren't ripe will wither.");
  return notes;
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** docs/design/skills.md: how long a level-up toast keeps other toasts from replacing it. */
export const LEVEL_UP_MS = 2500;

/** How long the night lasts (docs/design/time.md), and with Reduce Motion (rule 6). */
export const NIGHT_MS = 2000;
export const CALM_NIGHT_MS = 600;

/** How deep a menu page is: the Crossroads is 0, your page 1, Inventory 2 (DS-7). */
function depth(page: Page): number {
  const parent = PAGES[page].parent;
  return parent ? depth(parent) + 1 : 0;
}
