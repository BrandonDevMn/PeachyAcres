import { useEffect, useState } from "react";
import type { BlessingResponse } from "@shared/types";
import { getBlessing } from "../api";
import { gameIcon } from "../icons";

// The Town News Board, docs/specs/042-monthly-blessings.md. Its top post is always this month's
// blessing; more posts may come later. The server says which month it is (UTC).

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export function NewsBoardScreen({ onOffline }: { onOffline: () => void }) {
  const [answer, setAnswer] = useState<BlessingResponse | null>(null);

  useEffect(() => {
    let live = true;
    getBlessing()
      .then((a) => live && setAnswer(a))
      .catch(onOffline);
    return () => {
      live = false;
    };
  }, [onOffline]);

  if (!answer) {
    return (
      <p role="status" className="pt-5 text-center text-stone-600">
        Reading the board…
      </p>
    );
  }
  const { blessing } = answer;
  return (
    <ul aria-label="News" className="flex flex-col gap-3">
      <li>
        <article aria-labelledby="blessing-title" className="flex gap-3 rounded-2xl border-2 border-amber-300 bg-amber-50 p-4 shadow-sm">
          <img src={gameIcon("blessing")} alt="" width={48} height={48} className="h-12 w-12 shrink-0" />
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-amber-800">This month</p>
            <h2 id="blessing-title" className="text-lg font-bold text-stone-800">
              {blessing ? blessing.name : `No blessing in ${MONTHS[answer.month - 1]}`}
            </h2>
            <p className="text-stone-700">{blessing ? blessing.text : "There's no blessing this month. Check back next month!"}</p>
          </div>
        </article>
      </li>
    </ul>
  );
}
