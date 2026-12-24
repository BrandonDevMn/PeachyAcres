import { type ReactNode, useId, useState } from "react";

// A row of equal tabs and what's in them, docs/ux/town-screens.md TOWNUI-7 (and the News Board's,
// docs/design/news-board.md NEWS-1). Opens on `start`, or the first.

export interface Tab {
  name: string;
  content: ReactNode;
}

export default function Tabs({ label, tabs, start, still }: { label: string; tabs: readonly Tab[]; start?: string; /** In a pop-up: every tab is as tall as the tallest (up to a limit, then it scrolls), so what's under them never moves. */ still?: boolean }) {
  const id = useId();
  const [open, setOpen] = useState(() => Math.max(0, tabs.findIndex((t) => t.name === start)));
  return (
    <>
      <div role="tablist" aria-label={label} className="grid auto-cols-fr grid-flow-col gap-1 rounded-2xl bg-card p-1 shadow-sm">
        {tabs.map((t, i) => (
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
      <div className={still ? "grid min-h-24 shrink text-left text-sm *:[grid-area:1/1] *:max-h-52 *:overflow-y-auto *:overscroll-contain *:p-1" : "contents"}>
        {tabs.map((t, i) => (
          <div key={t.name} role="tabpanel" id={`${id}-panel-${i}`} aria-labelledby={`${id}-tab-${i}`} hidden={!still && i !== open} style={still && i !== open ? { visibility: "hidden" } : undefined}>
            {t.content}
          </div>
        ))}
      </div>
    </>
  );
}
