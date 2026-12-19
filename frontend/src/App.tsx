import { useCallback, useEffect, useRef, useState } from "react";
import type { Character, FarmProfile, GameDate } from "@shared/types";
import { OUTDATED_EVENT, RATE_LIMITED_EVENT, sleep, getCharacter, getFarm, getHealth, getSession, prefetchInventory } from "./api";
import { preloadIcons } from "./pwa/preload";
import LoadingScreen from "./components/LoadingScreen";
import { BACK_TO, PAGES, farmMenu, pondMenu, tunnelMenu, type Page } from "./menus";
import { pondFor } from "@shared/ponds";
import { farmIcon, menuIcon, personIcon } from "./icons";
import ShareButton from "./components/ShareButton";
import ActivityScreen from "./components/ActivityScreen";
import MerchantScreen from "./components/MerchantScreen";
import FieldScreen from "./components/FieldScreen";
import { fishingAt, miningAt } from "./activities";
import { GILL_MCREEL, PETUNIA_MCSPROUT, ROCKY_MCPEBBLE } from "./merchants";
import { tunnelFor } from "@shared/tunnels";
import ConfirmDialog from "./components/ConfirmDialog";
import { Morning, Night } from "./components/SleepNight";
import { dateFromDayCount, formatDate } from "./calendar";
import { hintSeen, markHintSeen } from "./pwa/hints";
import MenuItemRow, { BackRow } from "./components/MenuItemRow";
import CharacterScreen from "./components/CharacterScreen";
import FarmScreen from "./components/FarmScreen";
import InfoScreen from "./components/InfoScreen";
import InventoryGrid from "./components/InventoryGrid";
import ProfileScreen from "./components/ProfileScreen";
import SettingsScreen from "./components/SettingsScreen";
import AppShell, { type MenuBar } from "./components/AppShell";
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
  // Spec 022: sleeping at the farm. confirm (the sheet), night (the cover), morning (new date).
  const [sleepStep, setSleepStep] = useState<null | "confirm" | "night" | GameDate>(null);
  // Spec 015: the one-time "Tap to see your page" hint.
  const [showHint, setShowHint] = useState(() => !hintSeen());
  const [page, setPage] = useState<Page>("crossroads");
  // Which way the last menu change went, for the iOS-style slide (spec 014 rule 3).
  const [direction, setDirection] = useState<"push" | "pop">("push");
  const goOffline = useCallback(
    () => setStatus((now) => (now === "outdated" || now === "slowDown" ? now : "offline")),
    [],
  );

  // Spec 014 rules 1 and 7: fetch every icon in the background once; the loading screen waits for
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
    // Signed in (spec 002), then a character (spec 003), then the farm set up (spec 004), then
    // the farm's health.
    getSession()
      .then(async (session) => {
        if (session === "signedOut") return "signedOut" as const;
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

  // Spec 011 rule 6: the server can say this page is too old. That wins over every other screen,
  // so going offline never covers it up.
  useEffect(() => {
    const onOutdated = () => setStatus("outdated");
    window.addEventListener(OUTDATED_EVENT, onOutdated);
    return () => window.removeEventListener(OUTDATED_EVENT, onOutdated);
  }, []);

  // Spec 013 rule 4: too many requests shows "Slow down a little." (the reload screen still wins).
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

  // Moving on after sign-in or a setup step (spec 014 rule 2): the current screen stays, its
  // button busy, until the next one is ready. No loading screen in between.
  const advance = () => setAttempt((n) => n + 1);

  // Going to another menu page slides the way iOS does: deeper from the right, back from the left.
  const go = (next: Page) => {
    setDirection(depth(next) > depth(page) ? "push" : "pop");
    if (next === "player") {
      prefetchInventory(); // spec 014 rule 2: the backpack opens filled
      // Spec 015 rule 3: opening your page retires the hint for good.
      markHintSeen();
      setShowHint(false);
    }
    setPage(next);
  };

  // Spec 022 rule 4: the night lasts about 2 seconds (longer only if the server is slow).
  const goToSleep = async () => {
    setSleepStep("night");
    const calm = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    try {
      const [woke] = await Promise.all([sleep(), new Promise((r) => window.setTimeout(r, calm ? CALM_NIGHT_MS : NIGHT_MS))]);
      setPlayer((p) => (p ? { ...p, stats: woke.stats, date: woke.date } : p));
      setSleepStep(woke.date);
    } catch {
      setSleepStep(null);
      goOffline();
    }
  };

  // After "Delete everything" (spec 009): forget the player and start from the top later.
  const onDeleted = () => {
    setPlayer(null);
    setFarm(null);
    setPage("crossroads");
    setStatus("deleted");
  };


  // Menu screens get the menu top bar (spec 005). Each page's icon, pop-up text and back row come
  // from PAGES in menus.ts (specs 006 to 008).
  const inMenu = (status === "online" || status === "closed") && player;
  // Spec 021: the open pond is the one for the player's month (Sprong until time moves).
  const pond = pondFor(player?.date?.month ?? "sprong");
  const tunnel = tunnelFor(player?.date?.month ?? "sprong"); // spec 025, the same way
  const config =
    page === "farm" && farm
      ? farmMenu({ name: farm.name, iconSrc: farmIcon(farm.iconId) })
      : page === "pond"
        ? pondMenu(pond)
        : page === "tunnel"
          ? tunnelMenu(tunnel)
          : PAGES[page];
  const menu: MenuBar | undefined = inMenu
    ? {
        name: page === "player" ? player.userName : config.info.name,
        icon: { src: config.iconSrc, label: config.info.aboutLabel, alt: config.info.name },
        info: { title: config.info.name, text: config.info.info },
        player,
        onPlayer: () => go("player"),
        // Spec 015 rules 2 and 5: only on the Crossroads, only while it is open.
        hint: showHint && status === "online" && page === "crossroads",
      }
    : undefined;
  const back = config.parent && BACK_TO[config.parent];
  const backRow = config.parent && back && (
    <BackRow
      iconSrc={PAGES[config.parent].iconSrc}
      name={back.name}
      description={back.description}
      ariaLabel={back.ariaLabel}
      onClick={() => go(config.parent!)}
    />
  );

  // Each screen gets its entrance (spec 014 rule 3): menu to menu slides by direction, anything
  // else (setup steps, first arrival at the Crossroads) rises in gently. Decided once per screen,
  // so later re-renders never restart the animation.
  const screenKey = inMenu ? `menu-${page}` : status;
  const motionRef = useRef({ key: screenKey, cls: "screen-step" });
  if (motionRef.current.key !== screenKey) {
    const fromMenu = motionRef.current.key.startsWith("menu-");
    motionRef.current = { key: screenKey, cls: inMenu && fromMenu ? `screen-${direction}` : "screen-step" };
  }

  // Cold start (spec 014 rule 7): the full-screen loading screen, until the first screen is ready
  // and the icons have loaded.
  if (status === "checking" || (!iconsReady && status !== "offline" && status !== "outdated" && status !== "slowDown")) {
    return <LoadingScreen />;
  }

  return (
    <AppShell menu={menu}>
      {applyUpdate && <UpdateBanner onReload={applyUpdate} />}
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
      ) : status === "online" && page === "crossroads" ? (
        <section>
          <ul aria-label="Paths" className="flex flex-col gap-3">
            {farm && (
              <li>
                <MenuItemRow
                  iconSrc={farmIcon(farm.iconId)}
                  name={`Go to ${farm.name}`}
                  description="Your home and fields"
                  onClick={() => go("farm")}
                />
              </li>
            )}
            <li>
              <MenuItemRow
                iconSrc={menuIcon("peachyville")}
                name="Go to Peachyville"
                description="The town square, shops and neighbours"
                onClick={() => go("peachyville")}
              />
            </li>
            <li>
              <MenuItemRow
                iconSrc={menuIcon("fishing")}
                name="Go fishing"
                description="Ponds to cast a line in"
                onClick={() => go("fishing")}
              />
            </li>
            <li>
              <MenuItemRow
                iconSrc={menuIcon("mining")}
                name="Go mining"
                description="Tunnels to swing a pick in"
                onClick={() => go("mining")}
              />
            </li>
          </ul>
          <p className="pt-4 text-center text-sm text-stone-600">More paths coming soon.</p>
        </section>
      ) : menu && backRow ? (
        // Menus below the Crossroads start with the back row (spec 006 changes, v0.13).
        <section className="flex flex-col gap-3">
          {backRow}
          {status === "closed" ? (
            <p role="status" className="pt-5 text-center text-stone-600">
              {STATUS_TEXT.closed}
            </p>
          ) : page === "player" ? (
            <>
              <ul aria-label="Your things" className="flex flex-col gap-3">
                <li>
                  <MenuItemRow
                    iconSrc={menuIcon("inventory")}
                    name="Inventory"
                    description="Everything you carry"
                    onClick={() => go("inventory")}
                  />
                </li>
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
              </ul>
              <p className="pt-1 text-center text-sm text-stone-600">More coming soon.</p>
              <ShareButton />
            </>
          ) : page === "fishing" ? (
            <>
              <ul aria-label="Fishing spots" className="flex flex-col gap-3">
                <li>
                  <MenuItemRow iconSrc={menuIcon(pond.id)} name={pond.name} description={pond.line} onClick={() => go("pond")} />
                </li>
              </ul>
              <p className="pt-1 text-center text-sm text-stone-600">A new pond opens each season.</p>
            </>
          ) : page === "pond" || page === "tunnel" ? (
            <ActivityScreen
              key={page === "pond" ? pond.id : tunnel.id}
              activity={page === "pond" ? fishingAt(pond) : miningAt(tunnel)}
              stats={player!.stats}
              onStats={(stats) => setPlayer((p) => (p ? { ...p, stats } : p))}
              onRefresh={() => {
                void getCharacter()
                  .then((c) => c && setPlayer(c))
                  .catch(goOffline);
              }}
              onOffline={goOffline}
            />
          ) : page === "mining" ? (
            <>
              <ul aria-label="Tunnels" className="flex flex-col gap-3">
                <li>
                  <MenuItemRow iconSrc={menuIcon(tunnel.id)} name={tunnel.name} description={tunnel.line} onClick={() => go("tunnel")} />
                </li>
              </ul>
              <p className="pt-1 text-center text-sm text-stone-600">A new tunnel opens each season.</p>
            </>
          ) : page === "inventory" ? (
            <InventoryGrid onOffline={goOffline} />
          ) : page === "profile" ? (
            <ProfileScreen player={player!} onSaved={setPlayer} onOffline={goOffline} />
          ) : page === "settings" ? (
            <SettingsScreen onInfo={() => go("info")} onDeleted={onDeleted} onOffline={goOffline} />
          ) : page === "info" ? (
            <InfoScreen />
          ) : page === "peachyville" ? (
            // Spec 023 rule 1: the town's first person.
            <ul aria-label="People" className="flex flex-col gap-3">
              <li>
                <MenuItemRow iconSrc={personIcon("gill")} name="Gill McReel" description="Buys anything with fins" onClick={() => go("gill")} />
              </li>
              <li>
                <MenuItemRow iconSrc={personIcon("rocky")} name="Rocky McPebble" description="Buys stone and jewels" onClick={() => go("rocky")} />
              </li>
              <li>
                <MenuItemRow iconSrc={personIcon("petunia")} name="Petunia McSprout" description="Sells seeds, buys crops" onClick={() => go("petunia")} />
              </li>
            </ul>
          ) : page === "gill" || page === "rocky" || page === "petunia" ? (
            <MerchantScreen
              key={page}
              merchant={page === "gill" ? GILL_MCREEL : page === "rocky" ? ROCKY_MCPEBBLE : PETUNIA_MCSPROUT}
              month={player!.date?.month}
              onOffline={goOffline}
            />
          ) : page === "farm" ? (
            // Spec 022 rule 1: the farm's first action.
            <>
              <ul aria-label="Farm" className="flex flex-col gap-3">
                <li>
                  <MenuItemRow
                    iconSrc={menuIcon("sleep")}
                    name="Sleep"
                    description="Rest until tomorrow"
                    onClick={() => setSleepStep("confirm")}
                  />
                </li>
              </ul>
              {/* Spec 029: the field. Re-made after sleeping, so the new day shows. */}
              <FieldScreen
                key={player!.date?.dayCount ?? 0}
                date={player!.date}
                onStats={(stats) => setPlayer((p) => (p ? { ...p, stats } : p))}
                onOffline={goOffline}
              />
            </>
          ) : (
            <p role="status" className="pt-5 text-center text-stone-600">
              {STATUS_TEXT.online}
            </p>
          )}
        </section>
      ) : (
        <p role="status" className="pt-8 text-center text-stone-600">
          {STATUS_TEXT[status]}
        </p>
      )}
      </div>
      {sleepStep === "confirm" && (
        <ConfirmDialog
          tone="normal"
          title="Sleep until tomorrow?"
          text={`Your energy and health fill up, and it becomes ${formatDate(dateFromDayCount((player?.date?.dayCount ?? 0) + 1))}.`}
          confirmLabel="Sleep"
          cancelLabel="Not now"
          onConfirm={() => void goToSleep()}
          onCancel={() => setSleepStep(null)}
        />
      )}
      {sleepStep === "night" && <Night />}
      {sleepStep !== null && typeof sleepStep === "object" && <Morning date={sleepStep} onStart={() => setSleepStep(null)} />}
    </AppShell>
  );
}

/** How long the night lasts (spec 022 rule 4), and with Reduce Motion (rule 6). */
export const NIGHT_MS = 2000;
export const CALM_NIGHT_MS = 600;

/** How deep a menu page is: the Crossroads is 0, your page 1, Inventory 2 (spec 014). */
function depth(page: Page): number {
  const parent = PAGES[page].parent;
  return parent ? depth(parent) + 1 : 0;
}
