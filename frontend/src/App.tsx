import { useCallback, useEffect, useState } from "react";
import type { Character } from "@shared/types";
import { OUTDATED_EVENT, getCharacter, getFarm, getHealth, getSession } from "./api";
import { BACK_TO, PAGES, type Page } from "./menus";
import { menuIcon } from "./icons";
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
  | "outdated";

const STATUS_TEXT: Record<Exclude<Status, "offline" | "signedOut" | "noCharacter" | "noFarm" | "deleted" | "outdated">, string> = {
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
  const [page, setPage] = useState<Page>("crossroads");
  const goOffline = useCallback(() => setStatus((now) => (now === "outdated" ? now : "offline")), []);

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
        if (!(await getFarm())) return "noFarm" as const;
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

  const retry = () => {
    setStatus("checking");
    setAttempt((n) => n + 1);
  };

  // After "Delete everything" (spec 009): forget the player and start from the top later.
  const onDeleted = () => {
    setPlayer(null);
    setPage("crossroads");
    setStatus("deleted");
  };


  // Menu screens get the menu top bar (spec 005). Each page's icon, pop-up text and back row come
  // from PAGES in menus.ts (specs 006 to 008).
  const inMenu = (status === "online" || status === "closed") && player;
  const config = PAGES[page];
  const menu: MenuBar | undefined = inMenu
    ? {
        name: page === "player" ? player.userName : config.info.name,
        icon: { src: config.iconSrc, label: config.info.aboutLabel, alt: config.info.name },
        info: { title: config.info.name, text: config.info.info },
        player,
        onPlayer: () => setPage("player"),
      }
    : undefined;
  const back = config.parent && BACK_TO[config.parent];
  const backRow = config.parent && back && (
    <BackRow
      iconSrc={PAGES[config.parent].iconSrc}
      name={back.name}
      description={back.description}
      ariaLabel={back.ariaLabel}
      onClick={() => setPage(config.parent!)}
    />
  );

  return (
    <AppShell menu={menu}>
      {applyUpdate && <UpdateBanner onReload={applyUpdate} />}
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
        <SignInScreen onSignedIn={retry} onOffline={goOffline} />
      ) : status === "noCharacter" ? (
        <CharacterScreen onDone={retry} onOffline={goOffline} />
      ) : status === "noFarm" ? (
        <FarmScreen onDone={retry} onOffline={goOffline} />
      ) : status === "online" && page === "crossroads" ? (
        <section>
          <ul aria-label="Paths" className="flex flex-col gap-3">
            <li>
              <MenuItemRow
                iconSrc={menuIcon("peachyville")}
                name="Go to Peachyville"
                description="The town square, shops and neighbours"
                onClick={() => setPage("peachyville")}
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
                    onClick={() => setPage("inventory")}
                  />
                </li>
                <li>
                  <MenuItemRow
                    iconSrc={menuIcon("profile")}
                    name="Profile"
                    description="Your name and picture"
                    onClick={() => setPage("profile")}
                  />
                </li>
                <li>
                  <MenuItemRow
                    iconSrc={menuIcon("settings")}
                    name="Settings"
                    description="Game options"
                    onClick={() => setPage("settings")}
                  />
                </li>
              </ul>
              <p className="pt-1 text-center text-sm text-stone-600">More coming soon.</p>
            </>
          ) : page === "inventory" ? (
            <InventoryGrid onOffline={goOffline} />
          ) : page === "profile" ? (
            <ProfileScreen player={player!} onSaved={setPlayer} onOffline={goOffline} />
          ) : page === "settings" ? (
            <SettingsScreen onInfo={() => setPage("info")} onDeleted={onDeleted} onOffline={goOffline} />
          ) : page === "info" ? (
            <InfoScreen />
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
    </AppShell>
  );
}
