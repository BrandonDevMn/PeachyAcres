import { type ReactNode, createContext, useContext, useId, useState } from "react";
import { type PersonIcon, characterIcon, personIcon } from "../icons";
import { TOWN_BIOS } from "../menus";

// A place in town, docs/ux/town-screens.md TOWNUI-2 and TOWNUI-6 to TOWNUI-8: you and its person
// face to face, what they say, then the tabs, ending with Talk. Every townsperson's page uses it.

/** The player, for the face-to-face card. The app provides it; null until it's known. */
export const VisitorContext = createContext<{ userName: string; iconId: string } | null>(null);

/** One of the lines at random, never the one showing (unless it's the only one). */
export function nextLine(lines: readonly string[], showing: string, random: () => number): string {
  const others = lines.filter((l) => l !== showing);
  return others[Math.floor(random() * others.length)] ?? showing;
}

export interface TownTab {
  name: string;
  content: ReactNode;
}

const face = "h-24 w-24 rounded-2xl bg-peach-100 -scale-x-100"; // TOWNUI-6: mirrored, to face each other

export default function TownPage({
  person,
  name,
  line,
  says,
  testId,
  lines,
  onTalk,
  tabs,
  random = Math.random,
}: {
  person: PersonIcon;
  name: string;
  /** What they do, under their name. */
  line: string;
  says: string;
  /** The speech bubble's test id. */
  testId: string;
  /** What Talk picks from (TOWN-6). */
  lines: readonly string[];
  onTalk: (line: string) => void;
  /** Every tab but Talk, which is always last. */
  tabs: readonly TownTab[];
  random?: () => number;
}) {
  const visitor = useContext(VisitorContext);
  const id = useId();
  const [open, setOpen] = useState(0);
  const all: TownTab[] = [
    ...tabs,
    {
      name: "Talk",
      content: (
        <div className="flex flex-col gap-3 rounded-2xl bg-card p-4 shadow-sm">
          <p>{TOWN_BIOS[person]}</p>
          <button type="button" onClick={() => onTalk(nextLine(lines, says, random))} className="min-h-11 min-w-11 w-full rounded-xl bg-peach-600 px-3 font-semibold text-white active:bg-peach-500">
            Talk
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <div data-testid="person-card" className="flex flex-col gap-3 rounded-2xl bg-card p-3 shadow-sm">
        <div className="grid grid-cols-2 gap-2 text-center">
          <div className="flex min-w-0 flex-col items-center gap-1">
            {visitor && (
              <>
                <img src={characterIcon(visitor.iconId)} alt="" width={96} height={96} className={face} />
                <p className="w-full truncate font-rounded font-bold">{visitor.userName}</p>
              </>
            )}
          </div>
          <div className="flex min-w-0 flex-col items-center gap-1">
            <img src={personIcon(person)} alt={name} width={96} height={96} className={face} />
            <p className="font-rounded font-bold">{name}</p>
            <p className="text-sm leading-tight text-bark/80">{line}</p>
          </div>
        </div>
        <p data-testid={testId} aria-live="polite" className="relative rounded-2xl bg-peach-100 p-3 font-semibold">
          <span aria-hidden="true" className="absolute -top-1.5 left-3/4 h-3 w-3 -translate-x-1/2 rotate-45 bg-peach-100" />
          {says}
        </p>
      </div>

      <div role="tablist" aria-label={name} className="grid auto-cols-fr grid-flow-col gap-1 rounded-2xl bg-card p-1 shadow-sm">
        {all.map((t, i) => (
          <button
            key={t.name}
            type="button"
            role="tab"
            id={`${id}-tab-${i}`}
            aria-selected={i === open}
            aria-controls={`${id}-panel-${i}`}
            onClick={() => setOpen(i)}
            className={`min-h-11 min-w-11 rounded-xl px-1 font-semibold ${i === open ? "bg-peach-600 text-white" : "text-bark"}`}
          >
            {t.name}
          </button>
        ))}
      </div>
      {/* Every tab stays drawn, so what's typed or chosen in one is kept, and nothing pops in (SHELL-10). */}
      {all.map((t, i) => (
        <div key={t.name} role="tabpanel" id={`${id}-panel-${i}`} aria-labelledby={`${id}-tab-${i}`} hidden={i !== open}>
          {t.content}
        </div>
      ))}
    </div>
  );
}
