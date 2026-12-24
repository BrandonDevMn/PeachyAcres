import { OFFLINE_PLACES, type OfflinePlace } from "../offline";
import { PAGES } from "../menus";
import { menuIcon, shopIcon } from "../icons";

// docs/ux/offline.md: "Can't reach the farm" by default, with what works anyway under it; FE-17 reuses it for "Slow down a little."
export default function OfflineScreen({
  onRetry,
  onOpen,
  title = "Can't reach the farm",
  message = "Check your connection and try again.",
  button = "Try again",
}: {
  onRetry: () => void;
  /** OFF-1: shows the places that work, and opens one. */
  onOpen?: (place: OfflinePlace) => void;
  title?: string;
  message?: string;
  button?: string;
}) {
  return (
    <section className="flex min-h-full flex-col items-center justify-center gap-4 text-center">
      <h2 className="text-2xl font-bold">{title}</h2>
      <p className="text-stone-600">{message}</p>
      <button
        type="button"
        onClick={onRetry}
        className="min-h-11 min-w-11 rounded-xl bg-peach-600 px-6 text-base font-semibold text-white active:bg-peach-500"
      >
        {button}
      </button>
      {onOpen && (
        <section aria-labelledby="works-offline" className="mt-4 flex w-full flex-col gap-3 rounded-2xl bg-card p-4 shadow-sm">
          <h3 id="works-offline" className="font-rounded font-bold">
            These work without the internet
          </h3>
          <ul className="grid grid-cols-4 gap-2">
            {OFFLINE_PLACES.map((place) => (
              <li key={place} className="flex">
                <button type="button" onClick={() => onOpen(place)} className="flex min-h-11 min-w-11 w-full flex-col items-center gap-1 rounded-2xl px-0.5 py-1 active:bg-peach-100">
                  <img src={place === "library" ? shopIcon("paige") : menuIcon(place)} alt="" width={56} height={56} className="h-14 w-14 rounded-xl bg-peach-100" />
                  <span className="text-xs font-semibold leading-tight">{PAGES[place].name}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </section>
  );
}
