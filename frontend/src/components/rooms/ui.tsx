import type { ReactNode } from "react";

// What a room's screens share, docs/design/rooms.md.

const base = "min-h-12 w-full rounded-xl px-6 font-semibold";
export const mainButton = `${base} bg-peach-600 text-white active:bg-peach-500 disabled:bg-stone-300 disabled:text-stone-600`;
export const sideButton = `${base} border-2 border-peach-600 bg-white text-peach-600 active:bg-peach-100 disabled:opacity-50`;
export const Card = ({ title, children }: { title?: string; children: ReactNode }) => (
  <section aria-label={title} className="flex flex-col gap-3 rounded-2xl bg-card p-4 shadow-sm">
    {title && <h2 className="font-rounded text-lg font-bold">{title}</h2>}
    {children}
  </section>
);
/** What went wrong, read aloud. */
export const Problem = ({ children }: { children: string | null }) => (children ? <p role="alert" className="font-semibold text-red-700">{children}</p> : null);
