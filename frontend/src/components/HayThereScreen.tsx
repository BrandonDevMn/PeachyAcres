import { peachies } from "@shared/money";
import { balance } from "@shared/balance";
import { goldFor } from "@shared/hay-there";
import type { InventoryItem } from "@shared/items";
import type { PlayerStats } from "@shared/types";
import { useCallback, useEffect, useRef, useState } from "react";
import { landHayThere, startHayThere } from "../api";
import { type Flight, BALE, GROUND, HEIGHT, HEN, STEP, WIDTH, flap, ready, step, tumble } from "../hayThere";
import { GAME_PICTURES, iconSrc, itemIcon } from "../icons";
import { readPhone, writePhone } from "../phoneStore";
import { randomBelow } from "../random";
import type { Toast } from "./Toasts";

// Hay There, docs/design/hay-there.md. The flight is worked out in src/hayThere.ts and drawn on a canvas;
// the server hears about a run when it starts, and again only if it won Peachies (HAY-7).

const H = balance.hayThere;
/** How long she tumbles before the result shows, and how long after the crash the button waits, so a
 * last flap doesn't pay for a new run. */
export const TUMBLE_MS = 600;
export const BREATHER_MS = 1000;

interface Landing {
  id: string;
  bales: number;
}
/** A landing that's won Peachies and hasn't been paid, kept on the phone until it is. */
export const landingKey = (farmer: string) => `peachy-hay:${farmer.toLowerCase()}`;

const random = () => randomBelow(1_000_000) / 1_000_000;
const calm = () => typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const pictures = new Map<string, HTMLImageElement>();
function picture(src: string): HTMLImageElement | null {
  let img = pictures.get(src);
  if (!img) {
    img = new Image();
    img.src = src;
    pictures.set(src, img);
  }
  return img.complete && img.naturalWidth ? img : null;
}

/** The backdrop's outermost columns don't match the ones beside them, so they're left out. */
const SKY_TRIM = 2;

function draw(canvas: HTMLCanvasElement, f: Flight, still: boolean) {
  const g = canvas.getContext("2d");
  if (!g) return;
  const scale = canvas.width / WIDTH;
  g.setTransform(scale, 0, 0, scale, 0, 0);
  g.imageSmoothingEnabled = false;
  g.fillStyle = "#f9cab2";
  g.fillRect(0, 0, WIDTH, HEIGHT);
  const sky = picture(GAME_PICTURES.hayThere);
  if (sky) {
    // Every other copy is flipped, so the picture's edges always meet.
    const along = still ? 0 : Math.round(f.flown * 0.2 * scale) / scale; // whole dots, or the joins show
    for (let n = Math.floor(along / WIDTH); n * WIDTH < along + WIDTH; n++) {
      g.save();
      g.translate(n * WIDTH - along + (n % 2 ? WIDTH : 0), 0);
      g.scale(n % 2 ? -1 : 1, 1);
      g.drawImage(sky, SKY_TRIM, 0, sky.naturalWidth - 2 * SKY_TRIM, sky.naturalHeight, 0, 0, WIDTH, HEIGHT);
      g.restore();
    }
  }
  const bale = picture(iconSrc("game-hay-bale"));
  for (const t of f.towers) {
    const x = Math.round(t.x * scale) / scale;
    const bales = [];
    for (let y = t.top - BALE; y > -BALE; y -= BALE) bales.push(y);
    for (let y = t.bottom; y < HEIGHT; y += BALE) bales.push(y);
    for (const y of bales) {
      if (bale) g.drawImage(bale, x, y, BALE, BALE);
      else {
        g.fillStyle = "#e9b13b";
        g.fillRect(x, y, BALE, BALE);
      }
    }
  }
  g.fillStyle = "#a8743f";
  g.fillRect(0, HEIGHT - GROUND, WIDTH, GROUND);
  g.fillStyle = "#6b8f4e";
  g.fillRect(0, HEIGHT - GROUND, WIDTH, 5);
  const hen = picture(iconSrc(f.crashed ? "anim-hen-3" : f.falling < -80 ? "anim-hen-2" : "anim-hen-1"));
  if (hen) {
    g.save();
    g.translate(HEN.x, f.y);
    g.rotate(Math.max(-0.3, Math.min(0.7, f.falling / 700)));
    g.drawImage(hen, -HEN.size / 2, -HEN.size / 2, HEN.size, HEN.size);
    g.restore();
  }
}

const bales = (n: number) => `${n} ${n === 1 ? "bale" : "bales"}`;

export interface HayThereProps {
  farmer: string;
  stats: PlayerStats | undefined;
  onItems: (items: InventoryItem[]) => void;
  onStats: (stats: PlayerStats) => void;
  onToast?: (toast: Toast) => void;
  onOffline: () => void;
}

export default function HayThereScreen({ farmer, stats, onItems, onStats, onToast, onOffline }: HayThereProps) {
  // "waiting": a run is needed. "ready": paid for, the first tap starts it. "tumbling": just crashed.
  const [mode, setMode] = useState<"waiting" | "ready" | "flying" | "tumbling">("waiting");
  const [breather, setBreather] = useState(false);
  const [passed, setPassed] = useState(0);
  const [line, setLine] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const flight = useRef<Flight>(ready());
  const run = useRef<string | null>(null);
  const modeNow = useRef(mode);
  const alive = useRef(true);
  const go = (next: typeof mode) => {
    modeNow.current = next;
    setMode(next);
  };
  const tired = !!stats && stats.energy.current < H.energy;

  // HAY-6: the Peachies a run won are asked for once it's over. It stays on the phone until the server has
  // answered, so one that didn't get through is asked for again when the page next opens.
  const claim = useCallback(
    async ({ id, bales: count }: Landing) => {
      setBusy(true);
      try {
        const answer = await landHayThere({ runId: id, bales: count });
        writePhone(landingKey(farmer), null);
        if (answer.kind === "ok") {
          onItems(answer.result.items);
          onToast?.({ icon: itemIcon("gold"), text: `+${peachies(answer.result.goldWon)}` });
        }
        if (!alive.current) return;
        setLine(answer.kind === "ok" ? `You passed ${bales(count)} and won ${peachies(answer.result.goldWon)}.` : `You passed ${bales(count)}, but this run was already over.`);
        setBusy(false);
      } catch {
        if (alive.current) onOffline();
      }
    },
    [farmer, onItems, onToast, onOffline],
  );
  const latestClaim = useRef(claim);
  latestClaim.current = claim;

  /** The run is over: a crash, or leaving. */
  const land = useCallback(() => {
    const id = run.current;
    if (!id) return;
    run.current = null;
    const count = flight.current.bales;
    if (goldFor(count) > 0) {
      const landing: Landing = { id, bales: count };
      writePhone(landingKey(farmer), landing);
      void latestClaim.current(landing);
    }
    if (!alive.current) return;
    if (goldFor(count) === 0) setLine(`You passed ${bales(count)}. Every ${H.balesPerGold} wins 1 Peachy.`);
    if (!flight.current.crashed) return go("waiting"); // left, not crashed
    go("tumbling");
    setBreather(true);
    window.setTimeout(() => alive.current && go("waiting"), TUMBLE_MS);
    window.setTimeout(() => alive.current && setBreather(false), BREATHER_MS);
  }, [farmer]);

  useEffect(() => {
    alive.current = true;
    const waiting = readPhone<Landing>(landingKey(farmer));
    if (waiting && !run.current) void latestClaim.current(waiting);
    // HAY-6: switching apps ends the run, as leaving the page does.
    const onHide = () => document.hidden && modeNow.current === "flying" && land();
    document.addEventListener("visibilitychange", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      alive.current = false;
      land();
    };
  }, [farmer, land]);

  // The canvas is as sharp as the screen, and drawn on every frame: the pictures may still be loading.
  useEffect(() => {
    const el = canvas.current!;
    const still = calm();
    let frame = 0;
    let before: number | null = null;
    let owed = 0;
    const tick = (at: number) => {
      const width = Math.round((el.clientWidth || WIDTH) * Math.min(3, window.devicePixelRatio || 1));
      if (el.width !== width) {
        el.width = width;
        el.height = Math.round((width * HEIGHT) / WIDTH);
      }
      if (modeNow.current === "flying") {
        // A phone that stutters slows the flight; it never jumps the hen through a tower.
        owed += Math.min(0.1, before === null ? 0 : (at - before) / 1000);
        const had = flight.current.bales;
        while (owed >= STEP && !flight.current.crashed) {
          flight.current = step(flight.current, random);
          owed -= STEP;
        }
        const count = flight.current.bales;
        if (count !== had) {
          setPassed(count);
          // Even if the phone closes the app mid-flight, what's been won is kept.
          if (goldFor(count) > goldFor(had)) writePhone(landingKey(farmer), { id: run.current, bales: count });
        }
        if (flight.current.crashed) land();
      } else {
        owed = 0;
        if (modeNow.current === "tumbling" && before !== null) flight.current = tumble(flight.current, Math.min(0.1, (at - before) / 1000));
      }
      before = at;
      draw(el, flight.current, still);
      frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [farmer, land]);

  const start = async () => {
    if (busy) return;
    setBusy(true);
    setLine(null);
    try {
      const answer = await startHayThere();
      if (answer.kind === "ok") onStats(answer.result.stats);
      if (!alive.current) return;
      if (answer.kind === "ok") {
        run.current = answer.result.runId;
        flight.current = ready();
        setPassed(0);
        go("ready");
      } else setLine(`You need ${H.energy} energy to fly.`);
      setBusy(false);
    } catch {
      if (alive.current) onOffline();
    }
  };

  const tap = () => {
    if (modeNow.current !== "ready" && modeNow.current !== "flying") return;
    if (modeNow.current === "ready") go("flying");
    flight.current = flap(flight.current);
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="relative overflow-hidden rounded-2xl shadow-sm">
        <div
          role="button"
          tabIndex={0}
          aria-label="Flap"
          aria-disabled={mode === "waiting"}
          onPointerDown={tap}
          onKeyDown={(e) => {
            if (e.key !== " " && e.key !== "Enter") return;
            e.preventDefault();
            if (!e.repeat) tap();
          }}
          className="touch-none"
        >
          <canvas ref={canvas} aria-hidden="true" className="block aspect-[3/4] w-full bg-peach-100" />
        </div>
        {mode !== "waiting" && (
          <p data-testid="bales" className="pointer-events-none absolute inset-x-0 top-3 text-center font-rounded text-6xl font-bold text-white tabular-nums [text-shadow:0_2px_0_#34241c,2px_0_0_#34241c,-2px_0_0_#34241c,0_-2px_0_#34241c]">
            {passed}
          </p>
        )}
        {mode === "ready" && <p className="pointer-events-none absolute inset-x-0 bottom-1/4 text-center text-xl font-bold text-bark">Tap to flap</p>}
        {mode === "waiting" && (
          <div className="absolute inset-x-4 top-1/2 flex -translate-y-1/2 flex-col gap-3 rounded-2xl bg-card p-4 text-center shadow-sm">
            <p role="status" data-testid="hay-says" className="font-semibold">
              {line ?? `Flap between the hay bales. Every ${H.balesPerGold} you pass wins 1 Peachy.`}
            </p>
            <button
              type="button"
              disabled={busy || breather || tired}
              onClick={() => void start()}
              className="flex h-16 min-h-11 w-full flex-col items-center justify-center rounded-2xl bg-peach-600 px-6 font-semibold text-white shadow-sm active:bg-peach-500 disabled:bg-stone-300 disabled:text-stone-600"
            >
              <span className="text-xl">{passed || line ? "Fly again" : "Fly"}</span>
              <span className="text-sm font-normal opacity-90">Free · {H.energy} energy</span>
            </button>
            {tired && <p className="text-sm font-semibold text-bark/80">You need {H.energy} energy to fly. Sleep at your farm to fill it up.</p>}
          </div>
        )}
      </div>
    </div>
  );
}
