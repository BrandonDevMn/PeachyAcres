import type { Avatar } from "@shared/avatar";
import { toolsOf } from "@shared/tools";
import { type CSSProperties, useEffect, useLayoutEffect, useRef, useState } from "react";
import { colorFarmer } from "../avatar";
import { ELBOW, GRIP, HAND, HOP, MOVE_MS, PIECE, REACT_MS, SHOULDER, SLUMP, tracks } from "../avatarMoves";
import { AVATAR_PICTURES, itemIcon } from "../icons";
import { calm } from "../motion";
import { inUse, myTools } from "../myTools";
import { TOOL_DONE_EVENT, TOOL_USE_EVENT, type UsedTool } from "../toolUse";
import { pixelsOf } from "./AvatarPicture";

// The farmer on the bottom bar, in beta: docs/ux/avatar.md (AVATAR-13 to AVATAR-17).

const PIECES = 5;
const SHEET = { width: PIECE.width * PIECES, height: PIECE.height };
/** The pieces' places on the sheet (scripts/make-avatar.py). */
const [BODY, SLEEVE, FOREARM, EYES, REST] = [0, 1, 2, 3, 4];

let kept: { farmer: ImageData; parts: ImageData } | null = null;

const from = ([x, y]: readonly [number, number]): CSSProperties => ({ transformOrigin: `${(x / PIECE.width) * 100}% ${(y / PIECE.height) * 100}%` });

/** The tool's picture with its grip in the hand. */
function held(kind: UsedTool): CSSProperties {
  const { x, y, width } = GRIP[kind];
  return {
    width: `${(width / PIECE.width) * 100}%`,
    left: `${((HAND[0] - (x / 48) * width) / PIECE.width) * 100}%`,
    top: `${((HAND[1] - (y / 48) * width) / PIECE.height) * 100}%`,
    transformOrigin: `${(x / 48) * 100}% ${(y / 48) * 100}%`,
  };
}

interface Move {
  n: number;
  kind: UsedTool;
  itemId: string;
}

export default function BarAvatar({ avatar }: { avatar: Avatar }) {
  const canvases = useRef<(HTMLCanvasElement | null)[]>([]);
  const [pixels, setPixels] = useState(kept);
  const [move, setMove] = useState<Move | null>(null);
  const [figure, sleeve, forearm, tool] = [useRef<HTMLButtonElement>(null), useRef<HTMLDivElement>(null), useRef<HTMLDivElement>(null), useRef<HTMLImageElement>(null)];

  useEffect(() => {
    if (pixels) return;
    let here = true;
    Promise.all([pixelsOf(AVATAR_PICTURES.moving, SHEET), pixelsOf(AVATAR_PICTURES.movingParts, SHEET)]).then(
      ([farmer, parts]) => {
        kept = { farmer, parts };
        if (here) setPixels(kept);
      },
      () => {}, // No connection: nobody on the bar until the next time the game opens.
    );
    return () => {
      here = false;
    };
  }, [pixels]);
  useLayoutEffect(() => {
    if (!pixels) return;
    const sheet = new ImageData(colorFarmer(pixels.farmer.data, pixels.parts.data, avatar), SHEET.width, SHEET.height);
    canvases.current.forEach((canvas, n) => canvas?.getContext("2d")!.putImageData(sheet, -n * PIECE.width, 0));
  }, [pixels, avatar]);

  function react(how: Keyframe[]) {
    if (!calm()) figure.current?.animate?.(how, { duration: REACT_MS, easing: "ease-out" });
  }

  // AVATAR-14, AVATAR-15: the move as the action is sent; what it found once both are done.
  useEffect(() => {
    let timer = 0;
    let n = 0;
    let answer: boolean | null = null;
    const settle = () => {
      if (timer || answer === null) return;
      react(answer ? HOP : SLUMP);
      answer = null;
    };
    const used = (e: Event) => {
      const kind = (e as CustomEvent<UsedTool>).detail;
      const itemId = inUse(kind, myTools())?.itemId ?? toolsOf(kind)[0]!.itemId;
      answer = null;
      window.clearTimeout(timer);
      n += 1;
      setMove({ n, kind, itemId });
      timer = window.setTimeout(() => {
        timer = 0;
        setMove(null);
        settle();
      }, MOVE_MS);
    };
    const done = (e: Event) => {
      answer = (e as CustomEvent<boolean | null>).detail;
      settle();
    };
    window.addEventListener(TOOL_USE_EVENT, used);
    window.addEventListener(TOOL_DONE_EVENT, done);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener(TOOL_USE_EVENT, used);
      window.removeEventListener(TOOL_DONE_EVENT, done);
    };
  }, []);

  useLayoutEffect(() => {
    if (!move) return;
    const track = tracks(move.kind);
    // AVATAR-17: held still, at the move's first pose.
    const timing = calm() ? { duration: 0, fill: "forwards" as const } : { duration: MOVE_MS };
    const still = (k: Keyframe[]) => (calm() ? [{ transform: k[0]!.transform }, { transform: k[0]!.transform }] : k);
    const running = ([[sleeve, track.sleeve], [forearm, track.forearm], [tool, track.tool], [figure, track.body]] as const).map(([piece, k]) => piece.current?.animate?.(still(k), timing));
    return () => running.forEach((r) => r?.cancel());
  }, [move]);

  const piece = (n: number, className = "") => (
    <canvas
      ref={(c) => {
        canvases.current[n] = c;
      }}
      {...PIECE}
      className={`absolute inset-0 h-full w-full ${className}`}
    />
  );
  return (
    // AVATAR-13: flipped, so it faces left. Its feet are what it moves from.
    <div className="pointer-events-none absolute right-7 bottom-[calc(100%-0.5rem)] h-23 w-13 -scale-x-100">
      <button ref={figure} type="button" aria-label="Your farmer" onClick={() => react(HOP)} className="pointer-events-auto relative block h-full min-h-11 w-full min-w-11 origin-bottom touch-manipulation">
        <div className="avatar-breathe absolute inset-0 origin-bottom">
          {piece(BODY!)}
          <div className="avatar-blink absolute inset-0 origin-[50%_28%]">{piece(EYES!)}</div>
          {piece(REST!, move ? "invisible" : "")}
          <div ref={sleeve} data-testid="avatar-arm" className={`pointer-events-none absolute inset-0 ${move ? "" : "invisible"}`} style={from(SHOULDER)}>
            <div ref={forearm} className="absolute inset-0" style={from(ELBOW)}>
              {move && <img ref={tool} data-testid="avatar-tool" src={itemIcon(move.itemId as Parameters<typeof itemIcon>[0])} alt="" className="absolute max-w-none [image-rendering:pixelated]" style={held(move.kind)} />}
              {piece(FOREARM!)}
            </div>
            {piece(SLEEVE!)}
          </div>
        </div>
      </button>
    </div>
  );
}
