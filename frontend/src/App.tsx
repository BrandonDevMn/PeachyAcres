import { useEffect, useState } from "react";
import type { Character } from "@shared/types";
import { getCharacter, getFarm, getHealth, getSession } from "./api";
import { CROSSROADS, PEACHYVILLE, PLAYER_PAGE } from "./menus";
import MenuItemRow, { BackRow } from "./components/MenuItemRow";
import CharacterScreen from "./components/CharacterScreen";
import FarmScreen from "./components/FarmScreen";
import AppShell, { type MenuBar } from "./components/AppShell";
import InstallGate from "./components/InstallGate";
import OfflineScreen from "./components/OfflineScreen";
import RotatePrompt from "./components/RotatePrompt";
import SignInScreen from "./components/SignInScreen";
import UpdateBanner from "./components/UpdateBanner";
import { useMediaQuery } from "./hooks/useMediaQuery";
import { PHONE_QUERY, isStandalone, shouldShowInstallGate } from "./pwa/install";
import { useServiceWorkerUpdate } from "./pwa/useServiceWorkerUpdate";

type Status = "checking" | "signedOut" | "noCharacter" | "noFarm" | "online" | "closed" | "offline";

const STATUS_TEXT: Record<Exclude<Status, "offline" | "signedOut" | "noCharacter" | "noFarm">, string> = {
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
  const [page, setPage] = useState<"crossroads" | "player" | "peachyville">("crossroads");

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
      .catch(() => !cancelled && setStatus("offline"));
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const retry = () => {
    setStatus("checking");
    setAttempt((n) => n + 1);
  };

  // Menu screens get the menu top bar (spec 005): the Crossroads, the player page (spec 006) and
  // Peachyville (spec 007).
  const inMenu = (status === "online" || status === "closed") && player;
  const openPlayerPage = () => setPage("player");
  let menu: MenuBar | undefined;
  if (inMenu && page === "player") {
    menu = {
      name: player.userName,
      icon: { src: "/menus/your-page.png", label: PLAYER_PAGE.aboutLabel, alt: PLAYER_PAGE.name },
      info: { title: PLAYER_PAGE.name, text: PLAYER_PAGE.info },
      player,
      onPlayer: openPlayerPage,
    };
  } else if (inMenu && page === "peachyville") {
    menu = {
      name: PEACHYVILLE.name,
      icon: { src: "/menus/peachyville.png", label: PEACHYVILLE.aboutLabel, alt: PEACHYVILLE.name },
      info: { title: PEACHYVILLE.name, text: PEACHYVILLE.info },
      player,
      onPlayer: openPlayerPage,
    };
  } else if (inMenu) {
    menu = {
      name: CROSSROADS.name,
      icon: { src: "/menus/crossroads.png", label: CROSSROADS.aboutLabel, alt: CROSSROADS.name },
      info: { title: CROSSROADS.name, text: CROSSROADS.info },
      player,
      onPlayer: openPlayerPage,
    };
  }

  return (
    <AppShell menu={menu}>
      {applyUpdate && <UpdateBanner onReload={applyUpdate} />}
      {status === "offline" ? (
        <OfflineScreen onRetry={retry} />
      ) : status === "signedOut" ? (
        <SignInScreen onSignedIn={retry} onOffline={() => setStatus("offline")} />
      ) : status === "noCharacter" ? (
        <CharacterScreen onDone={retry} onOffline={() => setStatus("offline")} />
      ) : status === "noFarm" ? (
        <FarmScreen onDone={retry} onOffline={() => setStatus("offline")} />
      ) : status === "online" && page === "crossroads" ? (
        <section>
          <ul aria-label="Paths" className="flex flex-col gap-3">
            <li>
              <MenuItemRow
                iconSrc="/menus/peachyville.png"
                name="Go to Peachyville"
                description="The town square, shops and neighbours"
                onClick={() => setPage("peachyville")}
              />
            </li>
          </ul>
          <p className="pt-4 text-center text-sm text-stone-600">More paths coming soon.</p>
        </section>
      ) : menu && page !== "crossroads" ? (
        // Menus below the Crossroads start with the back row (spec 006 changes, v0.13).
        <section className="flex flex-col gap-3">
          <BackRow onClick={() => setPage("crossroads")} />
          <p role="status" className="pt-5 text-center text-stone-600">
            {STATUS_TEXT[status as "online" | "closed"]}
          </p>
        </section>
      ) : (
        <p role="status" className="pt-8 text-center text-stone-600">
          {STATUS_TEXT[status]}
        </p>
      )}
    </AppShell>
  );
}
