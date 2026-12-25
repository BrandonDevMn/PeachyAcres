import type { Avatar } from "@shared/avatar";
import type { InventoryItem } from "@shared/items";
import { toolsOf } from "@shared/tools";
import { type CSSProperties, useEffect, useLayoutEffect, useRef, useState } from "react";
import { draw, useDressed, useWornArmor } from "../avatarArt";
import { FRAME } from "../avatarLook";
import { ELBOW, GRIP, HAND, HOP, HOP_MS, MOVE_MS, SHOULDER, SLUMP, SLUMP_MS, tracks } from "../avatarMoves";
import { itemIcon } from "../icons";
import { calm } from "../motion";
import { inUse, myTools } from "../myTools";
import { TOOL_DONE_EVENT, TOOL_USE_EVENT, type UsedTool } from "../toolUse";

// The farmer on the bottom bar, in beta: docs/ux/avatar.md (AVATAR-13 to AVATAR-17).

type Layer = "still" | "moving" | "eyes" | "lids" | "sleeve" | "forearm" | "shoulder";
/** Half the frame: about two pixels for each of the sharpest phone's. */
const SIZE = { width: FRAME.width / 2, height: FRAME.height / 2 };

const percent = (n: number, of: number) => `${(n / of) * 100}%`;
const from = ([x, y]: readonly [number, number]): CSSProperties => ({ transformOrigin: `${percent(x, FRAME.width)} ${percent(y, FRAME.height)}` });

/** The tool's picture with its grip in the hand. */
function held(kind: UsedTool): CSSProperties {
  const { x, y, width } = GRIP[kind];
  return {
    width: percent(width, FRAME.width),
    left: percent(HAND[0] - (x / 48) * width, FRAME.width),
    top: percent(HAND[1] - (y / 48) * width, FRAME.height),
    transformOrigin: `${percent(x, 48)} ${percent(y, 48)}`,
  };
}

interface Move {
  n: number;
  kind: UsedTool;
  itemId: string;
}

export default function BarAvatar({ avatar, items }: { avatar: Avatar; items: readonly InventoryItem[] | null }) {
  const canvases = useRef<Partial<Record<Layer, HTMLCanvasElement | null>>>({});
  const dressed = useDressed(avatar, useWornArmor(items));
  const [move, setMove] = useState<Move | null>(null);
  const reaction = useRef<Animation | undefined>(undefined);
  const [figure, sleeve, forearm, tool] = [useRef<HTMLDivElement>(null), useRef<HTMLDivElement>(null), useRef<HTMLDivElement>(null), useRef<HTMLImageElement>(null)];

  useLayoutEffect(() => {
    if (dressed) for (const [layer, canvas] of Object.entries(canvases.current)) draw(canvas, [dressed[layer as Layer]]);
  }, [dressed]);

  function react(how: Keyframe[], duration: number) {
    if (!calm()) reaction.current = figure.current?.animate?.(how, { duration, easing: "ease-out" });
  }

  // AVATAR-14, AVATAR-15: the move as the action is sent; what it found once both are done.
  useEffect(() => {
    let timer = 0;
    let n = 0;
    let answer: boolean | null = null;
    const settle = () => {
      if (timer || answer === null) return;
      if (answer) react(HOP, HOP_MS);
      else react(SLUMP, SLUMP_MS);
      answer = null;
    };
    const used = (e: Event) => {
      const kind = (e as CustomEvent<UsedTool>).detail;
      const itemId = inUse(kind, myTools())?.itemId ?? toolsOf(kind)[0]!.itemId;
      answer = null;
      window.clearTimeout(timer);
      reaction.current?.cancel();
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

  const layer = (name: Layer, className = "") => (
    <canvas
      ref={(c) => {
        canvases.current[name] = c;
      }}
      {...SIZE}
      data-layer={name}
      className={`absolute inset-0 h-full w-full ${className}`}
    />
  );
  const moving = move ? "" : "invisible";
  return (
    // AVATAR-13: flipped, so it faces left. Its feet are what it moves from.
    <div className="pointer-events-none absolute right-[1.15rem] bottom-[calc(100%-0.5rem)] h-[6.65rem] w-[4.475rem] -scale-x-100">
      <div ref={figure} className="relative h-full w-full origin-bottom">
        <div className="avatar-breathe absolute inset-0 origin-bottom">
          {layer("still", move ? "invisible" : "")}
          {layer("moving", moving)}
          {layer("eyes", move ? "" : "avatar-eyes")}
          {layer("lids", move ? "invisible" : "avatar-lids")}
          <div ref={sleeve} data-testid="avatar-arm" className={`absolute inset-0 ${moving}`} style={from(SHOULDER)}>
            <div ref={forearm} className="absolute inset-0" style={from(ELBOW)}>
              {move && <img ref={tool} data-testid="avatar-tool" src={itemIcon(move.itemId as Parameters<typeof itemIcon>[0])} alt="" className="absolute max-w-none [image-rendering:pixelated]" style={held(move.kind)} />}
              {layer("forearm")}
            </div>
            {layer("sleeve")}
          </div>
          {layer("shoulder", moving)}
        </div>
        {/* Only the farmer itself takes the tap, not the room round it for a hat. */}
        <button type="button" aria-label="Your farmer" onClick={() => react(HOP, HOP_MS)} className="pointer-events-auto absolute inset-x-[13.6%] bottom-0 h-[86.4%] min-h-11 min-w-11 touch-manipulation" />
      </div>
    </div>
  );
}
