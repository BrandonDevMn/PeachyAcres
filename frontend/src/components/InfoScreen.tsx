import { BUILD_INFO, type BuildInfo } from "@shared/build-info";
import { useEffect, useState } from "react";
import { getBuildInfo } from "../api";

// The Info page, docs/specs/009-settings.md rule 6: the page's and the server's build stamps.

/** "Dec 18, 2026, 3:42 PM · 6ead015" in the phone's timezone, or "Development build". */
export function formatStamp(stamp: BuildInfo): string {
  if (!stamp.time) return "Development build";
  const when = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(stamp.time));
  return `${when} · ${stamp.commit}`;
}

export default function InfoScreen() {
  const [server, setServer] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getBuildInfo()
      .then((stamp) => !cancelled && setServer(formatStamp(stamp)))
      .catch(() => !cancelled && setServer("unknown"));
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <dl className="flex flex-col gap-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-peach-100">
      <div>
        <dt className="text-sm text-stone-600">Game (frontend)</dt>
        <dd className="font-semibold">{formatStamp(BUILD_INFO)}</dd>
      </div>
      <div>
        <dt className="text-sm text-stone-600">Server (backend)</dt>
        <dd className="font-semibold">{server ?? "…"}</dd>
      </div>
    </dl>
  );
}
