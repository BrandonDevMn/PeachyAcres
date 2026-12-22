import type { FieldSlot, GameDate, JobsResponse, PlotsResponse } from "@shared/types";
import { useEffect, useState } from "react";
import { getField, getJobs, getPlots } from "../api";
import { MONTH_NAMES, dateFromDayCount } from "../calendar";
import { DAYS, comingUp } from "../comingUp";
import { known, remember } from "../known";
import { knownField, rememberField } from "./FieldScreen";

// The Calendar page, docs/ux/calendar.md: this season's days, and what's coming up. It only shows;
// time moves by sleeping (TIME-4).

/** Every plot's slots as last known, or null if any plot hasn't been read yet. */
function knownSlots(): FieldSlot[] | null {
  const plots = known<PlotsResponse>("plots")?.plots;
  const fields = plots?.map(({ plot }) => knownField(plot));
  return fields?.every((f): f is FieldSlot[] => f !== null) ? fields.flat() : null;
}

export default function CalendarScreen({ date, onOffline }: { date: GameDate; onOffline: () => void }) {
  const [slots, setSlots] = useState<FieldSlot[] | null>(knownSlots);
  const [jobs, setJobs] = useState<JobsResponse["jobs"] | null>(known<JobsResponse>("jobs")?.jobs ?? null);

  useEffect(() => {
    let live = true;
    const fields = getPlots().then((p) => Promise.all(remember("plots", p).plots.map(({ plot }) => getField(plot).then((s) => rememberField(plot, s)))));
    Promise.all([fields, getJobs()])
      .then(([all, board]) => {
        remember("jobs", board);
        if (!live) return;
        setSlots(all.flat());
        setJobs(board.jobs);
      })
      .catch(() => live && onOffline());
    return () => {
      live = false;
    };
  }, [onOffline]);

  const { events, tooLate } = comingUp(date, slots ?? [], jobs ?? []);
  const first = date.dayCount - date.day + 1;

  return (
    <div className="flex flex-col gap-4">
      <section aria-labelledby="calendar-season" className="rounded-2xl bg-card p-3 shadow-sm">
        <h2 id="calendar-season" className="mb-2 text-center font-rounded text-lg font-bold">
          {MONTH_NAMES[date.month]} · Year {date.year}
        </h2>
        <ol className="grid grid-cols-6 gap-1">
          {Array.from({ length: DAYS }, (_, i) => {
            const day = i + 1;
            const today = events.filter((e) => e.dayCount === first + i);
            const icons = [...new Set(today.map((e) => e.icon))];
            const isToday = day === date.day;
            return (
              <li
                key={day}
                data-testid={`day-${day}`}
                aria-current={isToday ? "date" : undefined}
                aria-label={[`${MONTH_NAMES[date.month]} ${day}`, ...(isToday ? ["today"] : []), ...today.map((e) => e.text)].join(", ")}
                className={`flex min-h-12 flex-col items-center gap-0.5 rounded-lg p-1 ${isToday ? "bg-peach-600 text-white" : day < date.day ? "bg-peach-100/40 text-bark/70" : "bg-peach-100"}`}
              >
                <span className="text-sm font-semibold tabular-nums leading-none">{day}</span>
                <span className="flex justify-center">
                  {icons.slice(0, 3).map((icon) => (
                    <img key={icon} src={icon} alt="" width={20} height={20} className={`h-5 w-5 rounded ${icons.length > 2 ? "-mx-0.5" : ""}`} />
                  ))}
                </span>
              </li>
            );
          })}
        </ol>
      </section>

      {tooLate.map((line) => (
        <p key={line} data-testid="too-late" className="rounded-2xl bg-peach-100 p-3 font-semibold">
          {line}
        </p>
      ))}

      <section aria-labelledby="calendar-next">
        <h2 id="calendar-next" className="mb-2 px-1 font-rounded text-lg font-bold">
          Coming up
        </h2>
        <ul className="flex flex-col gap-2">
          {events.map((e, i) => {
            const on = dateFromDayCount(e.dayCount);
            return (
              <li key={i} className="flex items-center gap-3 rounded-2xl bg-card p-3 shadow-sm">
                <img src={e.icon} alt="" width={40} height={40} className="h-10 w-10 shrink-0 rounded-lg bg-peach-100" />
                <div className="min-w-0">
                  <p className="text-sm text-bark/70">{e.dayCount === date.dayCount ? "Today" : e.dayCount === date.dayCount + 1 ? "Tomorrow" : `${MONTH_NAMES[on.month]} ${on.day}`}</p>
                  <p className="font-semibold">{e.text}</p>
                </div>
              </li>
            );
          })}
        </ul>
        {events.some((e) => e.kind === "ripe" && e.dayCount > date.dayCount) && (
          <p className="mt-2 text-center text-sm text-bark/70">Ripe days count on watering every day, today too.</p>
        )}
      </section>
    </div>
  );
}
