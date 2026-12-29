import { oddsOf } from "@shared/chance";

const LIGHT = { green: "bg-green-500", yellow: "bg-yellow-300", red: "bg-red-600" } as const;

/** ACT-17: how good a chance is: a word with a small circle, never a number. The Math button has the number. */
export default function Odds({ chance, className = "" }: { chance: number; className?: string }) {
  const { words, light } = oddsOf(chance);
  return (
    <span className={`inline-flex items-center gap-1 ${className}`}>
      <span aria-hidden="true" data-light={light} className={`h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-white ${LIGHT[light]}`} />
      {words}
    </span>
  );
}
