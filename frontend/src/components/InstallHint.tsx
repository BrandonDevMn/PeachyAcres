import { useState } from "react";
import { dismissInstallHint, isInstallHintDismissed, isIos, isStandalone } from "../pwa/install";

// iOS has no install button, so players in a Safari tab are told how to add the game.
export default function InstallHint() {
  const [dismissed, setDismissed] = useState(isInstallHintDismissed);

  if (dismissed || isStandalone() || !isIos(window.navigator.userAgent)) return null;

  const dismiss = () => {
    dismissInstallHint();
    setDismissed(true);
  };

  return (
    <aside className="mb-3 flex items-center gap-3 rounded-xl bg-peach-100 p-3 text-sm">
      <p className="flex-1">Install Peachy Acres: tap Share, then Add to Home Screen.</p>
      <button
        type="button"
        onClick={dismiss}
        className="min-h-11 min-w-11 rounded-lg px-3 font-semibold text-peach-600"
      >
        Dismiss
      </button>
    </aside>
  );
}
