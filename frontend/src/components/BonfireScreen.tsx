import type { BonfireResponse } from "@shared/types";
import { type CSSProperties, useEffect, useState } from "react";
import { getBonfire } from "../api";
import { BONFIRE_PICTURES } from "../icons";
import { known, remember } from "../known";
import FullScreen, { FullScreenButton } from "./FullScreen";

// The bonfire, docs/ux/bonfire.md (FIREUI): a fire to watch, and nothing else. The server only says whether there is one
// (docs/design/bonfire.md).

const calm = () => typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Each painting's shape, and where its logs are: the fire's middle, foot and width, in percent of the picture. */
const PLACES = {
  small: { src: BONFIRE_PICTURES.scene, shape: 1174 / 1340, middle: 48.7, foot: 22, across: 38 },
  full: { src: BONFIRE_PICTURES.tall, shape: 852 / 1847, middle: 50.5, foot: 24, across: 41 },
} as const;

/** FIREUI-3: leaning left, tall, leaning right, low, and round again. */
const FLAMES = [BONFIRE_PICTURES.flame2, BONFIRE_PICTURES.flame1, BONFIRE_PICTURES.flame4, BONFIRE_PICTURES.flame3];
/** How long each flame shows, in seconds. */
const EACH = 0.3;

/** Where each spark starts across the fire, how big it is, how far it drifts, how long it takes and when it first goes. */
const SPARKS = [
  { left: 42, size: 4, drift: -14, seconds: 3.1, wait: 0 },
  { left: 55, size: 3, drift: 18, seconds: 3.7, wait: 0.8 },
  { left: 48, size: 5, drift: 9, seconds: 4.3, wait: 1.5 },
  { left: 62, size: 3, drift: 26, seconds: 3.4, wait: 2.1 },
  { left: 36, size: 3, drift: -24, seconds: 4.1, wait: 2.7 },
  { left: 52, size: 4, drift: -8, seconds: 5.2, wait: 3.6 },
] as const;

export default function BonfireScreen({ onOffline, onWalter }: { onOffline: () => void; onWalter: () => void }) {
  const [bonfire, setBonfire] = useState(() => known<BonfireResponse>("bonfire"));
  /** FIREUI-4. */
  const [full, setFull] = useState(false);

  useEffect(() => {
    getBonfire()
      .then((b) => setBonfire(remember("bonfire", b)))
      .catch(onOffline);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- loads once on open
  }, []);

  if (!bonfire) {
    return (
      <p role="status" className="pt-5 text-center text-stone-600">
        Lighting the fire…
      </p>
    );
  }
  if (!bonfire.built) {
    return (
      <div className="flex flex-col gap-3 rounded-2xl bg-card p-4 text-center shadow-sm">
        <p className="font-semibold">No bonfire yet.</p>
        <p className="text-bark/80">Walter Wall can build you one.</p>
        <button type="button" onClick={onWalter} className="min-h-11 min-w-11 w-full rounded-xl bg-peach-600 px-3 font-semibold text-white active:bg-peach-500">
          Visit Walter
        </button>
      </div>
    );
  }
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="relative min-h-40 flex-1">
        <Fire at="small" still={full || calm()} />
        <FullScreenButton onClick={() => setFull(true)} />
      </div>
      {full && (
        <FullScreen label="Your bonfire, full screen" onClose={() => setFull(false)}>
          <Fire at="full" still={calm()} />
        </FullScreen>
      )}
    </div>
  );
}

/** FIREUI-2, FIREUI-3: the painting covers its box, and the fire is placed on the painting, so it's always on the logs. */
function Fire({ at, still }: { at: keyof typeof PLACES; still: boolean }) {
  const { src, shape, middle, foot, across } = PLACES[at];
  const place = { left: `${middle - across / 2}%`, bottom: `${foot}%`, width: `${across}%` };
  return (
    <div role="img" aria-label="Your bonfire, burning at night" data-testid="bonfire" className={`tank relative h-full w-full overflow-hidden bg-[#0d1a3a] ${at === "full" ? "" : "rounded-3xl shadow-md ring-2 ring-white/80"}`}>
      <div className="fire-picture" style={{ "--shape": shape } as CSSProperties}>
        <img src={src} alt="" decoding="sync" className="absolute inset-0 h-full w-full" />
        <div data-testid="glow" className={`fire-light absolute ${still ? "" : "fire-glow"}`} style={{ left: `${middle - across * 1.3}%`, bottom: `${foot - 12}%`, width: `${across * 2.6}%` }} />
        <div className={`absolute aspect-[352/492] ${still ? "" : "fire-sway"}`} style={place}>
          {(still ? [BONFIRE_PICTURES.flame1] : FLAMES).map((flame, n) => (
            <img key={flame} data-testid="flame" src={flame} alt="" decoding="sync" className={`absolute inset-0 h-full w-full ${still ? "" : "fire-flame"}`} style={still ? undefined : { animationDuration: `${EACH * FLAMES.length}s`, animationDelay: `${(n - FLAMES.length) * EACH}s` }} />
          ))}
        </div>
        {!still && (
          <div className="absolute aspect-[352/492]" style={place}>
            {SPARKS.map(({ left, size, drift, seconds, wait }) => (
              <span key={wait} className="fire-spark absolute bottom-[45%] rounded-full bg-amber-300" style={{ left: `${left}%`, width: size, height: size, animationDuration: `${seconds}s`, animationDelay: `${wait}s`, "--drift": `${drift}px` } as CSSProperties} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
