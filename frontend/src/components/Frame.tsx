import { type CSSProperties, type ReactNode, useCallback, useLayoutEffect, useRef } from "react";
import { type Fit, setHost, setRoom, useView } from "../frame";
import Backdrop from "./Backdrop";

// The game's frame, docs/ux/layouts.md. On an upright phone it isn't there at all (`contents`) and the game fills the screen.
// Anywhere else it's a fixed size, grown or shrunk to fit. Being transformed, everything `fixed` inside is fixed to it.
// What's inside never moves in the tree, so turning the screen keeps every page and game as it was (LAYOUT-4).

const px = (v: string) => parseFloat(v) || 0;

function Stage({ name, fit, children }: { name: string; fit: Fit | null; children: ReactNode }) {
  const style = fit
    ? ({
        left: fit.left,
        top: fit.top,
        width: fit.width,
        height: fit.height,
        transform: `scale(${fit.scale})`,
        // The frame is clear of the clock and the island, and what's inside is measured by the frame, not the screen.
        "--safe-top": "0px",
        "--safe-bottom": "0px",
        "--vh": `${fit.height / 100}px`,
        "--strip": "none",
      } as CSSProperties)
    : undefined;
  return (
    <div data-testid={`stage-${name}`} data-scale={fit?.scale} style={style} className={fit ? "fixed origin-top-left overflow-hidden rounded-[1.25rem] shadow-2xl" : "contents"}>
      {children}
    </div>
  );
}

export default function Frame({ children }: { children: ReactNode }) {
  const view = useView();
  const probe = useRef<HTMLDivElement>(null);
  const pops = useCallback((el: HTMLDivElement | null) => setHost("pops", el), []);
  const tall = useCallback((el: HTMLDivElement | null) => setHost("tall", el), []);
  const whole = useCallback((el: HTMLDivElement | null) => setHost("whole", el), []);

  useLayoutEffect(() => {
    const el = probe.current!;
    const measure = () => {
      const pad = getComputedStyle(el);
      setRoom({
        width: el.clientWidth || window.innerWidth,
        height: el.clientHeight || window.innerHeight,
        safe: { top: px(pad.paddingTop), right: px(pad.paddingRight), bottom: px(pad.paddingBottom), left: px(pad.paddingLeft) },
      });
    };
    measure();
    window.addEventListener("resize", measure);
    const watch = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    watch?.observe(el);
    return () => {
      window.removeEventListener("resize", measure);
      watch?.disconnect();
      setRoom(null);
    };
  }, []);

  return (
    <>
      <div
        ref={probe}
        aria-hidden="true"
        className="pointer-events-none invisible fixed inset-0 pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)]"
      />
      {view.main && <Backdrop />}
      <Stage name="main" fit={view.main}>
        {children}
        <div ref={pops} className="contents" />
      </Stage>
      {/* LAYOUT-6: covers the page only while something is in it (index.css). */}
      <div className={view.tall ? "tall-layer" : "contents"}>
        {view.tall && <Backdrop />}
        <Stage name="tall" fit={view.tall}>
          <div ref={tall} data-tall-host className="contents" />
        </Stage>
      </div>
      {/* LAYOUT-10: no frame and no farm, over all of it. */}
      <div ref={whole} data-testid="whole" className="whole-layer" />
    </>
  );
}
