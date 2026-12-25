import { type Avatar, headwearOf } from "@shared/avatar";
import type { InventoryItem } from "@shared/items";
import { useEffect, useMemo, useRef, useState } from "react";
import { type Art, type Dressed, FARMER, FRAME, type Picture, type Placed, dress } from "./avatarLook";
import { PIECE_SHEET } from "./avatarPieces";
import { AVATAR_PICTURES, headwearPictures, itemIcon } from "./icons";
import { inUse, useMyTools } from "./myTools";

// The avatar's pictures, read once and kept, and the farmer dressed in them (docs/ux/avatar.md AVATAR-9 to AVATAR-11).

type Size = { width: number; height: number };
const kept = new Map<string, Picture>();
const ICON: Size = { width: 48, height: 48 };

/** A picture's pixels, just as they are in the file. */
async function read(src: string, { width, height }: Size): Promise<void> {
  if (kept.has(src)) return;
  const image = new Image();
  image.src = src;
  await image.decode();
  const canvas = document.createElement("canvas");
  Object.assign(canvas, { width, height });
  const pen = canvas.getContext("2d")!;
  pen.drawImage(image, 0, 0);
  kept.set(src, { width, height, data: pen.getImageData(0, 0, width, height).data });
}

/** The armor in use, or null: AVATAR-20. */
export function useWornArmor(items: readonly InventoryItem[] | null | undefined): InventoryItem["itemId"] | null {
  return (inUse("armor", useMyTools(items))?.itemId as InventoryItem["itemId"] | undefined) ?? null;
}

/** The tab and the bar wear the same thing, so the last one dressed is kept. */
let last: { key: string; dressed: Dressed } | null = null;

/** The farmer dressed. Null until its pictures are in; then the last one that could be, so nothing flashes while a new hat loads. */
export function useDressed(avatar: Avatar, armor: InventoryItem["itemId"] | null): Dressed | null {
  const wear = headwearOf(avatar.headwear);
  const hat = wear.kind === "none" ? null : headwearPictures(wear.id);
  const mail = avatar.showArmor && armor ? itemIcon(armor) : null;
  const needs: [string, Size][] = [
    [AVATAR_PICTURES.farmer, FARMER],
    [AVATAR_PICTURES.parts, FARMER],
    [AVATAR_PICTURES.pieces, PIECE_SHEET],
    [AVATAR_PICTURES.piecesParts, PIECE_SHEET],
    ...(hat ? ([[hat.front, FRAME], [hat.back, FRAME], [hat.fit, FRAME]] as [string, Size][]) : []),
    ...(mail ? ([[mail, ICON]] as [string, Size][]) : []),
  ];
  const key = JSON.stringify([avatar.skin, avatar.hair, avatar.eyes, hat?.front, mail]);
  const ready = needs.every(([src]) => kept.has(src));
  const [, again] = useState(0);
  useEffect(() => {
    if (ready) return;
    let here = true;
    Promise.all(needs.map(([src, size]) => read(src, size))).then(
      () => here && again((n) => n + 1),
      () => {}, // No connection: AVATAR-11.
    );
    return () => {
      here = false;
    };
  }, [key, ready]);
  const shown = useRef<Dressed | null>(null);
  return useMemo(() => {
    if (!ready) return shown.current;
    if (last?.key !== key) {
      const get = (src: string) => kept.get(src)!;
      const art: Art = {
        farmer: get(AVATAR_PICTURES.farmer),
        parts: get(AVATAR_PICTURES.parts),
        pieces: get(AVATAR_PICTURES.pieces),
        piecesParts: get(AVATAR_PICTURES.piecesParts),
        ...(hat && { headwear: { front: get(hat.front), back: get(hat.back), fit: get(hat.fit) } }),
        ...(mail && { armor: get(mail) }),
      };
      last = { key, dressed: dress(art, avatar, wear.kind) };
    }
    shown.current = last.dressed;
    return last.dressed;
  }, [key, ready]);
}

/** Draws pieces on a canvas that shows the whole frame, whatever its size. */
export function draw(canvas: HTMLCanvasElement | null, pieces: readonly (Picture | Placed | null)[]): void {
  const pen = canvas?.getContext("2d");
  if (!canvas || !pen) return;
  pen.clearRect(0, 0, canvas.width, canvas.height);
  pen.imageSmoothingQuality = "high";
  const scale = canvas.width / FRAME.width;
  for (const piece of pieces) {
    if (!piece) continue;
    const { picture, x, y } = "picture" in piece ? piece : { picture: piece, x: 0, y: 0 };
    const own = document.createElement("canvas");
    Object.assign(own, { width: picture.width, height: picture.height });
    own.getContext("2d")!.putImageData(new ImageData(picture.data as Uint8ClampedArray<ArrayBuffer>, picture.width, picture.height), 0, 0);
    pen.drawImage(own, x * scale, y * scale, picture.width * scale, picture.height * scale);
  }
}
