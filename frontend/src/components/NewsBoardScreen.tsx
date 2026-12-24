import { peachies } from "@shared/money";
import { balance } from "@shared/balance";
import { type InventoryItem, itemName } from "@shared/items";
import type { BlessingResponse, JobsResponse, PlayerStats, TownJob } from "@shared/types";
import { useEffect, useState } from "react";
import { finishJob, getBlessing, getInventory, getJobs } from "../api";
import { withEnergy } from "../energy";
import { gameIcon, itemIcon, personIcon } from "../icons";
import { known, remember } from "../known";
import { booksFor } from "../library";
import { useSwitch } from "../switches";
import { personName } from "../townspeople";
import { UPDATES, updateTitle } from "../updates";
import { heartsText } from "./Hearts";
import Tabs from "./Tabs";
import type { Toast } from "./Toasts";

// The Town News Board, docs/design/news-board.md: this month's blessing (docs/design/time.md, TIME-10)
// always on top, then Jobs and Updates. The server says which month it is (UTC) and runs the jobs.

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

function Blessing({ onOffline }: { onOffline: () => void }) {
  const [answer, setAnswer] = useState<BlessingResponse | null>(known<BlessingResponse>("blessing"));

  useEffect(() => {
    let live = true;
    getBlessing()
      .then((a) => live && setAnswer(remember("blessing", a)))
      .catch(onOffline);
    return () => {
      live = false;
    };
  }, [onOffline]);

  if (!answer) {
    return (
      <p role="status" className="py-5 text-center text-stone-600">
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

const heartsWith = (board: JobsResponse, job: TownJob) => board.hearts.find((h) => h.person === job.person)?.hearts ?? 0;

/** NEWS-2 to NEWS-6: the jobs, each with what it pays and a button to hand the items over. */
function Jobs({ bag, energy, onStats, onItems, onOffline, onToast }: { bag: InventoryItem[] | null; energy?: number; onStats?: (stats: PlayerStats) => void; onItems?: (items: InventoryItem[]) => void; onOffline: () => void; onToast?: (toast: Toast) => void }) {
  const [board, setBoard] = useState<JobsResponse | null>(known<JobsResponse>("jobs"));
  const [items, setItems] = useState<InventoryItem[] | null>(bag);
  const [fresh, setFresh] = useState(false); // DS-15: the buttons wait for the fresh answer
  const [busy, setBusy] = useState(false);

  const show = (next: JobsResponse, inventory: InventoryItem[]) => {
    setBoard(remember("jobs", { jobs: next.jobs, hearts: next.hearts }));
    setItems(inventory);
    onItems?.(inventory);
  };
  const load = () => Promise.all([getJobs(), getInventory()]).then(([b, i]) => {
    show(b, i);
    setFresh(true);
  });
  useEffect(() => {
    load().catch(onOffline);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- loads once on open
  }, []);

  const finish = async (job: TownJob) => {
    if (busy) return;
    setBusy(true);
    try {
      const before = heartsWith(board!, job);
      const result = await finishJob(job.id);
      if (result.kind === "done") {
        show(result.answer, result.answer.items);
        onStats?.(result.answer.stats);
        onToast?.({ icon: itemIcon("gold"), text: `+${peachies(result.answer.goldEarned)}` });
        const gained = heartsWith(result.answer, job) - before;
        if (gained > 0) onToast?.({ icon: gameIcon("heart-full"), text: `+${heartsText(gained)} heart with ${personName(job.person)}` });
      } else {
        await load(); // done or expired elsewhere: show what's really there
      }
      setBusy(false);
    } catch {
      onOffline();
    }
  };

  if (!board || !items) {
    return (
      <ul aria-label="Loading" aria-busy="true" className="flex flex-col gap-3">
        {[0, 1, 2].map((i) => (
          <li key={i} className="h-32 animate-pulse rounded-2xl bg-peach-100" />
        ))}
      </ul>
    );
  }
  if (board.jobs.length === 0) return <p className="pt-2 text-center text-bark/70">No jobs left today. New ones go up after you sleep.</p>;
  return (
    <ul aria-label="Jobs" className="flex flex-col gap-3">
      {board.jobs.map((job) => {
        const have = items.find((i) => i.itemId === job.itemId)?.quantity ?? 0;
        const name = itemName(job.itemId);
        return (
          <li key={job.id} className="flex flex-col gap-3 rounded-2xl bg-card p-3 shadow-sm">
            <div className="flex items-center gap-3">
              <img src={personIcon(job.person)} alt="" width={56} height={56} className="h-14 w-14 shrink-0 rounded-xl bg-peach-100" />
              <div className="min-w-0 flex-1">
                <p className="font-bold">{personName(job.person)}</p>
                <p>
                  Needs {job.quantity} {name}
                </p>
                <p className="text-sm text-bark/70">{job.daysLeft === 1 ? "Last day" : `${job.daysLeft} days left`}</p>
              </div>
              <img src={itemIcon(job.itemId)} alt="" width={48} height={48} className="h-12 w-12 shrink-0 rounded-xl bg-peach-100" />
            </div>
            <p className="flex items-center gap-1.5 text-sm font-semibold">
              <img src={itemIcon("gold")} alt="" width={20} height={20} className="h-5 w-5" />
              {peachies(job.pay)}
              {heartsWith(board, job) < balance.jobs.maxHearts && (
                <>
                  <img src={gameIcon("heart-full")} alt="" width={20} height={20} className="ml-2 h-5 w-5" />
                  {heartsText(balance.jobs.heartsPerJob)} heart
                </>
              )}
            </p>
            <button
              type="button"
              disabled={busy || !fresh || have < job.quantity}
              onClick={withEnergy(energy, balance.jobs.energy, () => finish(job))}
              aria-label={have < job.quantity ? undefined : `Give ${personName(job.person)} ${job.quantity} ${name}`}
              className="min-h-11 min-w-11 w-full rounded-xl bg-peach-600 px-3 font-semibold text-white active:bg-peach-500 disabled:bg-stone-300 disabled:text-stone-600"
            >
              {have < job.quantity ? `You have ${have} of ${job.quantity} ${name}` : `Give ${job.quantity} ${name} · ${balance.jobs.energy} energy`}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** NEWS-8: what changed, newest version first. */
function Updates({ onBook }: { onBook: (book: { id: string; title: string }) => void }) {
  const books = booksFor(useSwitch("beta"));
  return (
    <ul aria-label="Updates" className="flex flex-col gap-3">
      {UPDATES.map((u) => (
        <li key={u.date} className="flex flex-col gap-2 rounded-2xl bg-card p-4 shadow-sm">
          <h2 className="font-rounded text-lg font-bold">{updateTitle(u.date)}</h2>
          <ul className="flex list-disc flex-col gap-2 pl-5">
            {u.lines.map((line) => {
              const book = books.find((b) => b.id === line.book);
              return (
                <li key={line.text}>
                  {line.text}
                  {book && (
                    <button type="button" onClick={() => onBook({ id: book.id, title: book.title })} className="flex min-h-11 min-w-11 items-center text-left font-semibold text-peach-600">
                      In the library: {book.title} ›
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </li>
      ))}
    </ul>
  );
}

export function NewsBoardScreen({
  bag = null,
  energy,
  onStats,
  onItems,
  onOffline,
  onToast,
  onBook = () => {},
}: {
  bag?: InventoryItem[] | null;
  /** NEWS-5: delivering costs energy. */
  energy?: number;
  onStats?: (stats: PlayerStats) => void;
  onItems?: (items: InventoryItem[]) => void;
  onOffline: () => void;
  onToast?: (toast: Toast) => void;
  /** Opens a library book from an update. */
  onBook?: (book: { id: string; title: string }) => void;
}) {
  return (
    <div className="flex flex-col gap-4">
      <Blessing onOffline={onOffline} />
      <Tabs
        label="News Board"
        tabs={[
          { name: "Jobs", content: <Jobs bag={bag} energy={energy} onStats={onStats} onItems={onItems} onOffline={onOffline} onToast={onToast} /> },
          { name: "Updates", content: <Updates onBook={onBook} /> },
        ]}
      />
    </div>
  );
}
