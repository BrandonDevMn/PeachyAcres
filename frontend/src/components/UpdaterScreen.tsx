import { BUILD_INFO, type BuildInfo } from "@shared/build-info";
import { useEffect, useState } from "react";
import { getBuildInfo } from "../api";
import { checkForUpdate } from "../pwa/updater";

// The Updater, docs/ux/misc.md (MISC-5 to MISC-8): when the game was last updated, and a button to do it now.

/** "Dec 18, 2026, 3:42 PM · 6ead015" in the phone's timezone, or "Development build". */
export function formatStamp(stamp: BuildInfo): string {
  if (!stamp.time) return "Development build";
  const when = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(stamp.time));
  return `${when} · ${stamp.commit}`;
}

/** The same in rows: the date, the time and the build. */
export function stampRows(stamp: BuildInfo): [string, string][] {
  const at = stamp.time ? new Date(stamp.time) : null;
  const part = (style: Intl.DateTimeFormatOptions) => (at ? new Intl.DateTimeFormat(undefined, style).format(at) : "Development build");
  return [
    ["Date", part({ dateStyle: "long" })],
    ["Time", part({ timeStyle: "short" })],
    ["Build", stamp.commit],
  ];
}

type Step = "idle" | "checking" | "updating" | "latest" | "failed";
const BUTTON: Partial<Record<Step, string>> = { checking: "Checking…", updating: "Updating…" };
const SAYS: Partial<Record<Step, string>> = {
  updating: "Found one! The game will start again in a moment.",
  latest: "You have the latest version.",
  failed: "Couldn't check. Try again in a moment.",
};

export default function UpdaterScreen() {
  const [server, setServer] = useState("…");
  const [step, setStep] = useState<Step>("idle");
  const busy = step === "checking" || step === "updating";

  useEffect(() => {
    let live = true;
    getBuildInfo()
      .then((stamp) => live && setServer(formatStamp(stamp)))
      .catch(() => live && setServer("unknown"));
    return () => {
      live = false;
    };
  }, []);

  const check = async () => {
    setStep("checking");
    try {
      setStep(await checkForUpdate({ onFound: () => setStep("updating") }));
    } catch {
      setStep("failed");
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <section aria-labelledby="last-update" className="rounded-2xl bg-card p-4 shadow-sm">
        <h2 id="last-update" className="mb-2 font-rounded text-lg font-bold">Last update</h2>
        <dl className="flex flex-col gap-2">
          {[...stampRows(BUILD_INFO), ["Server", server] as const].map(([name, value]) => (
            <div key={name} className="flex items-baseline justify-between gap-4">
              <dt className="text-bark/70">{name}</dt>
              <dd className="text-right font-semibold">{value}</dd>
            </div>
          ))}
        </dl>
      </section>
      <button
        type="button"
        disabled={busy}
        onClick={() => void check()}
        className="min-h-14 min-w-11 w-full rounded-2xl bg-peach-600 px-6 text-lg font-semibold text-white shadow-sm active:bg-peach-500 disabled:bg-stone-300 disabled:text-stone-600"
      >
        {BUTTON[step] ?? "Check for update"}
      </button>
      <p role="status" className="min-h-6 text-center font-semibold text-bark/80">{SAYS[step]}</p>
    </div>
  );
}
