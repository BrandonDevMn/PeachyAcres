import type { Page } from "../menus";

// Peachyville as a grid, docs/specs/046-town-grid.md: two columns of tiles, each a picture, a
// name and the short line, in the town's order. VoiceOver reads "Gill McReel, Buys anything with fins".

export interface TownPlace {
  icon: string;
  name: string;
  line: string;
  to: Page;
}

export default function TownGrid({ places, onGo }: { places: readonly TownPlace[]; onGo: (page: Page) => void }) {
  return (
    <ul aria-label="People" className="grid grid-cols-2 gap-3">
      {places.map((p) => (
        <li key={p.to}>
          <button
            type="button"
            aria-label={`${p.name}, ${p.line}`}
            onClick={() => onGo(p.to)}
            className="flex h-full min-h-11 min-w-11 w-full flex-col items-start gap-2 rounded-2xl bg-white p-3 text-left shadow-sm ring-1 ring-peach-100 active:bg-peach-100"
          >
            <img src={p.icon} alt="" width={80} height={80} className="h-20 w-20 shrink-0 rounded-xl bg-peach-100" />
            <span className="w-full">
              <span className="block font-rounded font-bold leading-tight">{p.name}</span>
              <span className="mt-0.5 block text-sm leading-snug text-stone-600">{p.line}</span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
