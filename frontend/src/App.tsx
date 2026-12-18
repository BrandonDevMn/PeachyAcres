import { useEffect, useState } from "react";
import { getHealth } from "./api";
import AppShell from "./components/AppShell";
import InstallGate from "./components/InstallGate";
import OfflineScreen from "./components/OfflineScreen";
import RotatePrompt from "./components/RotatePrompt";
import UpdateBanner from "./components/UpdateBanner";
import { useMediaQuery } from "./hooks/useMediaQuery";
import { PHONE_QUERY, isStandalone, shouldShowInstallGate } from "./pwa/install";
import { useServiceWorkerUpdate } from "./pwa/useServiceWorkerUpdate";

type Status = "checking" | "online" | "closed" | "offline";

const STATUS_TEXT: Record<Exclude<Status, "offline">, string> = {
  checking: "Checking the farm gate...",
  online: "The farm is open!",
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

  useEffect(() => {
    let cancelled = false;
    getHealth()
      .then((h) => !cancelled && setStatus(h.db ? "online" : "closed"))
      .catch(() => !cancelled && setStatus("offline"));
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const retry = () => {
    setStatus("checking");
    setAttempt((n) => n + 1);
  };

  return (
    <AppShell>
      {applyUpdate && <UpdateBanner onReload={applyUpdate} />}
      {status === "offline" ? (
        <OfflineScreen onRetry={retry} />
      ) : (
        <p role="status" className="pt-8 text-center text-stone-600">
          {STATUS_TEXT[status]}
        </p>
      )}
    </AppShell>
  );
}
