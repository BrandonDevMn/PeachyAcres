import type { Avatar } from "@shared/avatar";
import type { InventoryItem } from "@shared/items";
import { toolsOf } from "@shared/tools";
import { type CSSProperties, useEffect, useLayoutEffect, useRef, useState } from "react";
import { draw, useDressed } from "../avatarArt";
import { FRAME } from "../avatarLook";
import { ELBOW, FLINCH, FLINCH_MS, GRIP, HAND, HOP, HOP_MS, MOVE_MS, SHOULDER, SLUMP, SLUMP_MS, tracks } from "../avatarMoves";
import { itemIcon } from "../icons";
import { calm } from "../motion";
import { inUse, myTools } from "../myTools";
import { type Reaction, TOOL_DONE_EVENT, TOOL_USE_EVENT, type UsedTool } from "../toolUse";

// An avatar that breathes, blinks and, when it `acts`, uses the player's tools: docs/ux/avatar.md (AVATAR-14, AVATAR-15, AVATAR-17, AVATAR-25). It's drawn facing
// right; whoever shows it says how tall it is and flips it.

type Layer = "still" | "moving" | "eyes" | "lids" | "sleeve" | "forearm" | "shoulder";
/** Half the frame: sharp enough at the sizes it's shown. */
const SIZE = { width: FRAME.width / 2, height: FRAME.height / 2 };
const REACTIONS: Record<Reaction, [Keyframe[], number]> = { hop: [HOP, HOP_MS], slump: [SLUMP, SLUMP_MS], flinch: [FLINCH, FLINCH_MS] };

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

export default function AvatarFigure({
  avatar,
  armor,
  acts = false,
  label,
  className = "",
}: {
  avatar: Avatar;
  armor: InventoryItem["itemId"] | null;
  /** The player's own: it uses their tools, and takes how it goes. */
  acts?: boolean;
  /** Who it is, when nothing beside it says so. */
  label?: string;
  className?: string;
}) {
  const canvases = useRef<Partial<Record<Layer, HTMLCanvasElement | null>>>({});
  const dressed = useDressed(avatar, armor);
  const [move, setMove] = useState<Move | null>(null);
  const reaction = useRef<Animation | undefined>(undefined);
  const [figure, sleeve, forearm, tool] = [useRef<HTMLDivElement>(null), useRef<HTMLDivElement>(null), useRef<HTMLDivElement>(null), useRef<HTMLImageElement>(null)];

  useLayoutEffect(() => {
    if (dressed) for (const [layer, canvas] of Object.entries(canvases.current)) draw(canvas, [dressed[layer as Layer]]);
  }, [dressed]);

  function react(how: Reaction) {
    const [frames, duration] = REACTIONS[how];
    if (!calm()) reaction.current = figure.current?.animate?.(frames, { duration, easing: "ease-out" });
  }

  // AVATAR-14, AVATAR-15: the move as the action is sent; how it went once both are done.
  useEffect(() => {
    if (!acts) return;
    let timer = 0;
    let n = 0;
    let answer: Reaction | null = null;
    const settle = () => {
      if (timer || !answer) return;
      react(answer);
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
      answer = (e as CustomEvent<Reaction | null>).detail;
      settle();
    };
    window.addEventListener(TOOL_USE_EVENT, used);
    window.addEventListener(TOOL_DONE_EVENT, done);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener(TOOL_USE_EVENT, used);
      window.removeEventListener(TOOL_DONE_EVENT, done);
    };
  }, [acts]);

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
    // Its feet are what it moves from.
    <div ref={figure} data-testid="avatar-figure" {...(label ? { role: "img", "aria-label": label } : {})} className={`pointer-events-none relative aspect-[720/1180] origin-bottom ${className}`}>
      <div className="avatar-breathe absolute inset-0 origin-bottom">
        {layer("still", move ? "invisible" : "")}
        {acts && layer("moving", moving)}
        {layer("eyes", move ? "" : "avatar-eyes")}
        {layer("lids", move ? "invisible" : "avatar-lids")}
        {acts && (
          <>
            <div ref={sleeve} data-testid="avatar-arm" className={`absolute inset-0 ${moving}`} style={from(SHOULDER)}>
              <div ref={forearm} className="absolute inset-0" style={from(ELBOW)}>
                {move && <img ref={tool} data-testid="avatar-tool" src={itemIcon(move.itemId as Parameters<typeof itemIcon>[0])} alt="" className="absolute max-w-none [image-rendering:pixelated]" style={held(move.kind)} />}
                {layer("forearm")}
              </div>
              {layer("sleeve")}
            </div>
            {layer("shoulder", moving)}
          </>
        )}
      </div>
    </div>
  );
}
