import { type PointerEvent, type RefObject, useCallback, useEffect, useRef, useState } from "react";
import { CONTROL_PICTURES } from "../../icons";
import { readPhone, writePhone } from "../../phoneStore";
import { Hands, RIM, type Spot, type Thumb, share } from "./hands";

// Controls that appear under one's thumbs, docs/ux/thumbs.md: a stick on the left and a button on the right. It lies over a game that fills
// the screen, and knows nothing of it.

const ARROWS: Readonly<Record<string, Spot>> = { ArrowUp: { x: 0, y: -1 }, ArrowDown: { x: 0, y: 1 }, ArrowLeft: { x: -1, y: 0 }, ArrowRight: { x: 1, y: 0 } };
const USED = "thumbs-used";
interface Used {
  stick?: boolean;
  button?: boolean;
}
const big = "pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 select-none";

export interface ThumbsProps {
  /** Where the game reads it. */
  held: RefObject<Thumb>;
  /** THUMB-5: something is over the game. */
  shut: boolean;
  /** What the two are for, said until each has been used once (THUMB-7). */
  says: { stick: string; button: string };
  /** What a mouse points away from, in points on the screen; its middle without it. */
  middle?: RefObject<Spot | null>;
}

export default function Thumbs({ held, shut, says, middle }: ThumbsProps) {
  const hands = useRef(new Hands());
  const keys = useRef(new Set<string>());
  const mouse = useRef<number | null>(null);
  const clicked = useRef(false);
  const box = useRef<HTMLDivElement>(null);
  const [, draw] = useState(0);
  const [used, setUsed] = useState<Used>(() => readPhone<Used>(USED) ?? {});

  const update = useCallback(() => {
    const { current: h } = hands;
    const arrows = [...keys.current].flatMap((k) => ARROWS[k] ?? []);
    const x = arrows.reduce((n, a) => n + a.x, 0);
    const y = arrows.reduce((n, a) => n + a.y, 0);
    held.current.way = h.stick ? h.way : x || y ? Math.atan2(y, x) : mouse.current;
    held.current.button = h.buttons.size > 0 || keys.current.has(" ") || clicked.current;
    setUsed((was) => {
      const now = { stick: was.stick || held.current.way !== null, button: was.button || held.current.button };
      if (now.stick === !!was.stick && now.button === !!was.button) return was;
      writePhone(USED, now);
      return now;
    });
    draw((n) => n + 1);
  }, [held]);
  const letGo = useCallback(() => {
    hands.current.clear();
    keys.current.clear();
    mouse.current = null;
    clicked.current = false;
    update();
  }, [update]);
  useEffect(() => {
    if (shut) letGo();
  }, [shut, letGo]);

  const closed = useRef(shut);
  closed.current = shut;
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (closed.current || (!ARROWS[e.key] && e.key !== " ")) return;
      e.preventDefault();
      mouse.current = null;
      keys.current.add(e.key);
      update();
    };
    const up = (e: KeyboardEvent) => keys.current.delete(e.key) && update();
    const hidden = () => document.hidden && letGo();
    // THUMB-5: turning the screen, not a window's bars coming and going.
    let tall = window.innerHeight > window.innerWidth;
    const turned = () => {
      const now = window.innerHeight > window.innerWidth;
      if (now !== tall) letGo();
      tall = now;
    };
    const stops: [EventTarget, string, EventListener][] = [
      [window, "keydown", down as EventListener],
      [window, "keyup", up as unknown as EventListener],
      [window, "blur", letGo],
      [window, "resize", turned],
      [document, "visibilitychange", hidden as EventListener],
    ];
    for (const [on, what, then] of stops) on.addEventListener(what, then);
    return () => {
      for (const [on, what, then] of stops) on.removeEventListener(what, then);
      hands.current.clear();
      Object.assign(held.current, { way: null, button: false });
    };
  }, [update, letGo, held]);

  const spot = (e: PointerEvent<HTMLElement>) => {
    const r = box.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top, width: r.width || window.innerWidth, height: r.height || window.innerHeight };
  };
  const onDown = (e: PointerEvent<HTMLElement>) => {
    e.preventDefault();
    if (e.pointerType === "mouse") clicked.current = true;
    else {
      const { x, y, width, height } = spot(e);
      hands.current.down(e.pointerId, x, y, width, height);
    }
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Lifted already.
    }
    update();
  };
  const onMove = (e: PointerEvent<HTMLElement>) => {
    const { x, y, width, height } = spot(e);
    if (e.pointerType === "mouse") {
      const from = middle?.current ?? { x: width / 2, y: height / 2 };
      mouse.current = Math.atan2(y - from.y, x - from.x);
      keys.current.clear();
      update();
    } else if (hands.current.move(e.pointerId, x, y)) update();
  };
  const onUp = (e: PointerEvent<HTMLElement>) => {
    if (e.pointerType === "mouse") clicked.current = false;
    hands.current.up(e.pointerId);
    update();
  };

  const { stick, buttons, way } = hands.current;
  const reach = stick ? Math.min(RIM * 0.62, Math.hypot(stick.to.x - stick.x, stick.to.y - stick.y)) : 0;
  const left = `${share(window.innerWidth, window.innerHeight) * 100}%`;
  const hint = "pointer-events-none absolute bottom-[calc(env(safe-area-inset-bottom)+2rem)] flex flex-col items-center text-center font-rounded text-lg font-bold text-white opacity-90 [text-shadow:0_2px_0_#34241c,2px_0_0_#34241c,-2px_0_0_#34241c,0_-2px_0_#34241c]";
  return (
    <div
      ref={box}
      data-testid="thumbs"
      className="absolute inset-0 touch-none select-none"
      onContextMenu={(e) => e.preventDefault()}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      onLostPointerCapture={onUp}
    >
      {!shut && !used.stick && !stick && (
        <span className={hint} style={{ left: 0, width: left }}>
          <img src={CONTROL_PICTURES.ring} alt="" className="h-16 w-16 opacity-70" />
          {says.stick}
        </span>
      )}
      {!shut && !used.button && !buttons.size && (
        <span className={hint} style={{ left, right: 0 }}>
          <img src={CONTROL_PICTURES.boost} alt="" className="h-16 w-16 opacity-70" />
          {says.button}
        </span>
      )}
      {stick && (
        <>
          <img data-testid="stick" src={CONTROL_PICTURES.ring} alt="" draggable={false} className={`${big} h-32 w-32 opacity-80`} style={{ left: stick.x, top: stick.y }} />
          <img src={CONTROL_PICTURES.knob} alt="" draggable={false} className={`${big} h-14 w-14`} style={{ left: stick.x + (way === null ? 0 : Math.cos(way) * reach), top: stick.y + (way === null ? 0 : Math.sin(way) * reach) }} />
        </>
      )}
      {[...buttons].map(([id, { x, y }]) => (
        <img key={id} data-testid="thumb-button" src={CONTROL_PICTURES.boost} alt="" draggable={false} className={`${big} h-24 w-24 opacity-85`} style={{ left: x, top: y }} />
      ))}
    </div>
  );
}
