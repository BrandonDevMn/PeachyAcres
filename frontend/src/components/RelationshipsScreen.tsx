import type { JobsResponse } from "@shared/types";
import { useEffect, useState } from "react";
import { getJobs } from "../api";
import { personIcon } from "../icons";
import { known, remember } from "../known";
import { TOWN_LIST } from "../townspeople";
import Hearts from "./Hearts";

// Relationships, docs/design/news-board.md NEWS-7: everyone in town and your hearts with them.

export default function RelationshipsScreen({ onOffline }: { onOffline: () => void }) {
  const [hearts, setHearts] = useState<JobsResponse["hearts"] | null>(known<JobsResponse>("jobs")?.hearts ?? null);

  useEffect(() => {
    getJobs()
      .then((board) => setHearts(remember("jobs", board).hearts))
      .catch(onOffline);
  }, [onOffline]);

  if (!hearts) {
    return (
      <p role="status" className="pt-5 text-center text-stone-600">
        Counting hearts…
      </p>
    );
  }
  return (
    <ul aria-label="Townspeople" className="flex flex-col gap-3">
      {TOWN_LIST.map((p) => (
        <li key={p.id} className="flex items-center gap-3 rounded-2xl bg-card p-3 shadow-sm">
          <img src={personIcon(p.id)} alt="" width={64} height={64} className="h-16 w-16 shrink-0 rounded-xl bg-peach-100" />
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <p className="font-bold leading-tight">{p.name}</p>
            <p className="text-sm leading-tight text-bark/70">{p.place}</p>
            <Hearts count={hearts.find((h) => h.person === p.id)?.hearts ?? 0} />
          </div>
        </li>
      ))}
    </ul>
  );
}
