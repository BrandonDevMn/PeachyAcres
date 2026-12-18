import { useEffect, useState } from "react";
import { getHealth } from "./api";
import AppShell from "./components/AppShell";
import InstallHint from "./components/InstallHint";
import OfflineScreen from "./components/OfflineScreen";
import RotatePrompt from "./components/RotatePrompt";
import UpdateBanner from "./components/UpdateBanner";
import { useServiceWorkerUpdate } from "./pwa/useServiceWorkerUpdate";

type Status = "checking" | "online" | "closed" | "offline";

const STATUS_TEXT: Record<Exclude<Status, "offline">, string> = {
  checking: "Checking the farm gate...",
  online: "The farm is open!",
  closed: "The farm is closed. Try again soon.",
};

export default function App() {
  const [status, setStatus] = useState<Status>("checking");
  const [attempt, setAttempt] = useState(0);
  const applyUpdate = useServiceWorkerUpdate();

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
    <>
      <RotatePrompt />
      <AppShell>
        {applyUpdate && <UpdateBanner onReload={applyUpdate} />}
        <InstallHint />
        {status === "offline" ? (
          <OfflineScreen onRetry={retry} />
        ) : (
          <p role="status" className="pt-8 text-center text-stone-600">
            {STATUS_TEXT[status]}
          </p>
        )}
      </AppShell>
    </>
  );
}
