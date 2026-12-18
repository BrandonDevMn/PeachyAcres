import { useState } from "react";

// Share the game, docs/specs/016-share.md. The link is the site's own address and carries nothing
// about the player (rule 5).

export const SHARE_TITLE = "Peachy Acres";
export const SHARE_TEXT = "Come farm with me in Peachy Acres! 🍑";
export const FEEDBACK_MS = 2000;

type Label = "idle" | "copied" | "failed";

export default function ShareButton() {
  const [label, setLabel] = useState<Label>("idle");
  const [busy, setBusy] = useState(false);

  const flash = (next: Label) => {
    setLabel(next);
    setTimeout(() => setLabel("idle"), FEEDBACK_MS);
  };

  const share = async () => {
    if (busy) return;
    const url = `${window.location.origin}/`;
    setBusy(true);
    try {
      if (typeof navigator.share === "function") {
        try {
          await navigator.share({ title: SHARE_TITLE, text: SHARE_TEXT, url });
        } catch (err) {
          // Closing the sheet without sharing is not an error (rule 3).
          if (!(err instanceof DOMException && err.name === "AbortError")) flash("failed");
        }
        return;
      }
      try {
        await navigator.clipboard.writeText(`${SHARE_TEXT} ${url}`);
        flash("copied");
      } catch {
        flash("failed");
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      onClick={() => void share()}
      className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-peach-600 px-6 py-3 font-semibold text-white active:bg-peach-500"
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 3v12" />
        <path d="M8 7l4-4 4 4" />
        <path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1" />
      </svg>
      <span aria-live="polite">
        {label === "copied" ? "Link copied" : label === "failed" ? "Couldn't share" : "Share Peachy Acres"}
      </span>
    </button>
  );
}
