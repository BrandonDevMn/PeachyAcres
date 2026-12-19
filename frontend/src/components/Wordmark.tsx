import { itemIcon } from "../icons";

// "Peachy Acres" with a thin terracotta line swooping under it around the peach,
// docs/specs/031-ux-modernization.md rule 7 (the Crossroads) and 034 rule 1 (the welcome).
export default function Wordmark() {
  return (
    <div aria-hidden="true" data-testid="wordmark" className="flex w-full flex-col items-center pt-1">
      <p className="font-rounded text-3xl font-bold">Peachy Acres</p>
      <div className="flex w-full items-start">
        <span className="mt-0 flex-1 border-t-2 border-peach-600" />
        <span className="flex h-9 w-16 items-end justify-center rounded-b-full border-2 border-t-0 border-peach-600 pb-0.5">
          <img src={itemIcon("peach")} alt="" width={28} height={28} className="h-7 w-7" />
        </span>
        <span className="flex-1 border-t-2 border-peach-600" />
      </div>
    </div>
  );
}
