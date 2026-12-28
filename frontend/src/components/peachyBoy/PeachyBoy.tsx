import { type PointerEvent, type ReactNode, type RefObject, useCallback, useEffect, useRef, useState } from "react";
import FullScreen from "../FullScreen";
import RulesButton from "../Rules";
import { LeaveButton, Panel } from "../rooms/gameUi";
import { mainButton } from "../rooms/ui";

// The Peachy Boy, docs/ux/peachy-boy.md: a handheld on the screen, a game on top and its buttons below. It knows nothing of the game.

export interface Held {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  a: boolean;
  b: boolean;
}
type Key = keyof Held;
export const nothingHeld = (): Held => ({ up: false, down: false, left: false, right: false, a: false, b: false });

const KEYS: Readonly<Record<string, Key>> = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right", x: "a", X: "a", z: "b", Z: "b" };
/** Nearer the D-pad's middle than this, in points, is no direction. */
const MIDDLE = 12;

/** PBOY-3: the directions a thumb there means: two between two. */
export function directions(x: number, y: number): Key[] {
  const d = Math.hypot(x, y);
  if (d < MIDDLE) return [];
  const out: Key[] = [];
  if (Math.abs(x) > d * 0.4) out.push(x < 0 ? "left" : "right");
  if (Math.abs(y) > d * 0.4) out.push(y < 0 ? "up" : "down");
  return out;
}

const INK = "shadow-[0_0_0_4px_#34241c,0_8px_0_3px_rgba(0,0,0,0.18)]";
const PAD: readonly { key: Key; at: string; arrow: string }[] = [
  { key: "up", at: "left-[52px] top-0", arrow: "M12 6l7 11H5z" },
  { key: "down", at: "left-[52px] top-[104px]", arrow: "M12 18L5 7h14z" },
  { key: "left", at: "left-0 top-[52px]", arrow: "M6 12L17 5v14z" },
  { key: "right", at: "left-[104px] top-[52px]", arrow: "M18 12L7 19V5z" },
];

export interface PeachyBoyProps {
  label: string;
  /** The shell's color, the game's own. */
  shell: string;
  /** Its library page (LIBUI-11). */
  rules: string;
  /** What's held now, for the game to read whenever it likes. */
  held: RefObject<Held>;
  onSelect?: () => void;
  /** Asks before leaving (ROOM-10); `stay` goes back to the game. */
  leaving: (stay: () => void) => ReactNode;
  /** More for the menu. */
  menu?: ReactNode;
  /** Under the menu's title, such as that the game goes on. */
  note?: string;
  /** Something of the game's over all of it, the menu too, such as the results; and what Escape does then. */
  cover?: { shown: ReactNode; onClose: () => void } | null;
  children: ReactNode;
}

export default function PeachyBoy({ label, shell, rules, held, onSelect, leaving, menu, note, cover = null, children }: PeachyBoyProps) {
  const [open, setOpen] = useState<null | "menu" | "leave">(null);
  const [lit, setLit] = useState<readonly Key[]>([]);
  const fingers = useRef(new Map<number, readonly Key[]>());
  const keys = useRef(new Set<Key>());
  const cross = useRef<HTMLDivElement>(null);
  const a = useRef<HTMLSpanElement>(null);
  const b = useRef<HTMLSpanElement>(null);

  const update = useCallback(() => {
    const now = new Set<Key>([...keys.current, ...[...fingers.current.values()].flat()]);
    for (const key of Object.keys(held.current) as Key[]) held.current[key] = now.has(key);
    setLit((was) => (was.length === now.size && was.every((k) => now.has(k)) ? was : [...now]));
  }, [held]);
  /** PBOY-4. */
  const letGo = useCallback(() => {
    fingers.current.clear();
    keys.current.clear();
    update();
  }, [update]);
  const covered = cover !== null;
  const shut = open !== null || covered;
  useEffect(() => {
    if (shut) letGo();
  }, [shut, letGo]);
  useEffect(() => {
    if (covered) setOpen(null);
  }, [covered]);

  const start = () => {
    if (cover) cover.onClose();
    else setOpen((was) => (was ? null : "menu"));
  };
  const latest = useRef({ start, onSelect, shut });
  latest.current = { start, onSelect, shut };
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const now = latest.current;
      if (now.shut) return;
      const key = KEYS[e.key];
      if (key) keys.current.add(key);
      else if (e.key === "Enter" && !e.repeat) now.start();
      else if (e.key === "Shift" && !e.repeat) now.onSelect?.();
      else return;
      e.preventDefault();
      update();
    };
    const up = (e: KeyboardEvent) => {
      const key = KEYS[e.key];
      if (key && keys.current.delete(key)) update();
    };
    const hidden = () => document.hidden && letGo();
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", letGo);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", letGo);
      document.removeEventListener("visibilitychange", hidden);
      letGo();
    };
  }, [update, letGo]);

  /** A whole side of the shell feels thumbs, so they needn't be exact. */
  const feels = (read: (x: number, y: number) => readonly Key[]) => {
    const at = (e: PointerEvent<HTMLElement>) => {
      fingers.current.set(e.pointerId, read(e.clientX, e.clientY));
      update();
    };
    const off = (e: PointerEvent<HTMLElement>) => {
      if (fingers.current.delete(e.pointerId)) update();
    };
    return {
      onPointerDown: (e: PointerEvent<HTMLElement>) => {
        e.preventDefault();
        at(e);
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Lifted already.
        }
      },
      onPointerMove: (e: PointerEvent<HTMLElement>) => fingers.current.has(e.pointerId) && at(e),
      onPointerUp: off,
      onPointerCancel: off,
      onLostPointerCapture: off,
    };
  };
  const from = (el: HTMLElement | null, x: number, y: number) => {
    const r = el!.getBoundingClientRect();
    return [x - r.left - r.width / 2, y - r.top - r.height / 2] as const;
  };
  const round = (key: "a" | "b", ref: RefObject<HTMLSpanElement | null>, at: string) => (
    <span ref={ref} data-testid={`button-${key}`} data-held={lit.includes(key)} className={`absolute flex h-20 w-20 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full font-rounded text-3xl font-bold ${INK} ${at} ${lit.includes(key) ? "bg-peach-100 text-peach-600" : "bg-cream text-bark/45"}`}>
      {key.toUpperCase()}
    </span>
  );
  const small = "flex min-h-11 min-w-20 flex-col items-center justify-center gap-1 text-sm font-bold text-bark before:h-3 before:w-11 before:rounded-full before:bg-cream before:shadow-[0_0_0_3px_#34241c] before:content-[''] active:before:bg-peach-100";

  return (
    <FullScreen label={label} closer={false} onClose={() => latest.current.start()}>
      <div className="flex h-full touch-none select-none flex-col bg-[#24140f] pt-[var(--safe-top,env(safe-area-inset-top))]" onContextMenu={(e) => e.preventDefault()}>
        <div className="relative min-h-0 flex-1 overflow-hidden">{children}</div>
        <div role="group" aria-label="Buttons" className="mt-2 grid h-[45%] max-h-[420px] min-h-[250px] shrink-0 grid-cols-2 grid-rows-[minmax(0,1fr)_auto] rounded-t-2xl pb-[calc(var(--safe-bottom,env(safe-area-inset-bottom))+0.5rem)]" style={{ backgroundColor: shell }}>
          <div data-testid="d-pad" className="relative" {...feels((x, y) => directions(...from(cross.current, x, y)))}>
            <div ref={cross} aria-hidden="true" className="absolute inset-0 m-auto h-[156px] w-[156px]">
              <i className={`absolute inset-x-0 inset-y-[52px] rounded-xl bg-cream ${INK}`} />
              <i className={`absolute inset-x-[52px] inset-y-0 rounded-xl bg-cream ${INK}`} />
              <i className="absolute inset-[48px] bg-cream" />
              {PAD.map(({ key, at, arrow }) => (
                <b key={key} data-testid={`pad-${key}`} data-held={lit.includes(key)} className={`absolute flex h-[52px] w-[52px] items-center justify-center rounded-xl ${at} ${lit.includes(key) ? "bg-peach-100 text-peach-600" : "text-bark/35"}`}>
                  <svg viewBox="0 0 24 24" width={22} height={22} fill="currentColor">
                    <path d={arrow} />
                  </svg>
                </b>
              ))}
            </div>
          </div>
          <div data-testid="a-b" className="relative" {...feels((x, y) => [Math.hypot(...from(a.current, x, y)) <= Math.hypot(...from(b.current, x, y)) ? "a" : "b"])}>
            {round("a", a, "left-[70%] top-[34%]")}
            {round("b", b, "left-[28%] top-[66%]")}
          </div>
          <div className="col-span-2 flex justify-center gap-8">
            <button type="button" onClick={onSelect} className={small}>
              Select
            </button>
            <button type="button" onClick={start} className={small}>
              Start
            </button>
          </div>
        </div>
      </div>
      {cover?.shown}
      {open === "menu" && !cover && (
        <Panel title={label}>
          {note && <p className="mt-2">{note}</p>}
          <div className="mt-5 flex flex-col gap-2">
            <button type="button" onClick={() => setOpen(null)} className={mainButton}>
              Keep playing
            </button>
            {menu}
            <RulesButton look="wide" page={rules} />
            <LeaveButton onClick={() => setOpen("leave")} />
          </div>
        </Panel>
      )}
      {open === "leave" && !cover && leaving(() => setOpen(null))}
    </FullScreen>
  );
}
