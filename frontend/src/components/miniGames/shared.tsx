import type { MiniStartResponse } from "@shared/types";
import { type ReactNode, useEffect, useRef } from "react";

// What the three mini games share, docs/design/mini-games.md.

export interface MiniGameProps {
  round: Pick<MiniStartResponse, "goes" | "finds">;
  /** Nothing moves and no tap counts. */
  paused: boolean;
  /** MINI-4: finds earned, by their places in the round's `finds`. */
  onEarn: (kept: number[]) => void;
  onOver: () => void;
}

/** Calls back with the seconds since the last frame while `running`: never more than a tenth, so a phone that stutters slows the game. */
export function useFrames(running: boolean, onFrame: (seconds: number) => void): void {
  const latest = useRef(onFrame);
  latest.current = onFrame;
  useEffect(() => {
    if (!running) return;
    let before: number | null = null;
    let frame = window.requestAnimationFrame(function tick(at) {
      const seconds = before === null ? 0 : Math.min(0.1, (at - before) / 1000);
      before = at;
      frame = window.requestAnimationFrame(tick);
      latest.current(seconds);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [running]);
}

/** Runs once, `ms` after `when` turns true. */
export function useAfter(when: boolean, ms: number, then: () => void): void {
  const latest = useRef(then);
  latest.current = then;
  useEffect(() => {
    if (!when) return;
    const timer = window.setTimeout(() => latest.current(), ms);
    return () => window.clearTimeout(timer);
  }, [when, ms]);
}

/** A game's picture, filling the screen. */
export const Behind = ({ src }: { src: string }) => <img src={src} alt="" draggable={false} className="pointer-events-none absolute inset-0 h-full w-full object-cover object-bottom" />;

/** The top of a game: beside the close button, under the clock. */
export const Top = ({ children }: { children: ReactNode }) => (
  <div className="pointer-events-none absolute left-4 right-18 top-[calc(env(safe-area-inset-top)+0.75rem)] flex min-h-11 flex-col justify-center rounded-2xl bg-card/90 px-3 py-1.5 text-sm font-semibold shadow-md">{children}</div>
);

export const Bar = ({ label, share, color = "bg-peach-600", children }: { label: string; share: number; color?: string; children?: ReactNode }) => (
  <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(share * 100)} className="relative h-3 overflow-hidden rounded-full bg-peach-100">
    <div className={`h-full rounded-full ${color}`} style={{ width: `${share * 100}%` }} />
    {children}
  </div>
);

/** Big words over a picture. */
export const Shout = ({ children, className = "" }: { children: ReactNode; className?: string }) => (
  <p className={`pointer-events-none text-center font-rounded text-4xl font-bold text-white [text-shadow:0_2px_0_#34241c,2px_0_0_#34241c,-2px_0_0_#34241c,0_-2px_0_#34241c] ${className}`}>{children}</p>
);
