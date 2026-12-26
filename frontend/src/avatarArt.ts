import type { Avatar } from "@shared/avatar";
import type { InventoryItem } from "@shared/items";
import { useEffect, useMemo, useRef, useState } from "react";
import { type Dressed, FRAME, type Picture, type Placed, dress, sheetsOf } from "./avatarLook";
import { avatarSheet, itemIcon } from "./icons";
import { inUse, useMyTools } from "./myTools";

// The avatar's pictures, read once and kept, and the farmer dressed in them (docs/ux/avatar.md AVATAR-9 to AVATAR-11).

type Size = { width: number; height: number };
/** The latest read stay, up to this many: all of them would fill a phone's memory, and an outfit needs about twenty. */
const READ = 48;
const kept = new Map<string, Picture>();
const ICON: Size = { width: 48, height: 48 };

/** A picture's pixels, just as they are in the file. */
async function read(src: string, { width, height }: Size): Promise<void> {
  const had = kept.get(src);
  if (had) {
    kept.delete(src);
    kept.set(src, had);
    return;
  }
  const image = new Image();
  image.src = src;
  await image.decode();
  const canvas = document.createElement("canvas");
  Object.assign(canvas, { width, height });
  const pen = canvas.getContext("2d", { willReadFrequently: true })!;
  pen.drawImage(image, 0, 0);
  kept.set(src, { width, height, data: pen.getImageData(0, 0, width, height).data });
}

/** The armor in use, or null: AVATAR-20. */
export function useWornArmor(items: readonly InventoryItem[] | null | undefined): InventoryItem["itemId"] | null {
  return (inUse("armor", useMyTools(items))?.itemId as InventoryItem["itemId"] | undefined) ?? null;
}

/** The last few dressed: the player's shows in more than one place, and a shopkeeper's on every visit. */
const wardrobe = new Map<string, Dressed>();
const KEEP = 4;

/** The avatar dressed. Null until its pictures are in; then the last one that could be, so nothing flashes while a new hat loads. */
export function useDressed(avatar: Avatar, armor: InventoryItem["itemId"] | null): Dressed | null {
  const mail = avatar.showArmor && armor ? itemIcon(armor) : null;
  const key = JSON.stringify([avatar, mail]);
  const needs = useMemo(() => [...[...sheetsOf(avatar)].map(([name, size]) => [avatarSheet(name), size] as const), ...(mail ? [[mail, ICON] as const] : [])], [key]);
  const shown = useRef<{ key: string; dressed: Dressed } | null>(null);
  // Once dressed, the sheets aren't needed any more.
  const ready = shown.current?.key === key || wardrobe.has(key) || needs.every(([src]) => kept.has(src));
  const [, again] = useState(0);
  useEffect(() => {
    if (ready) return;
    let here = true;
    Promise.all(needs.map(([src, size]) => read(src, size))).then(
      () => {
        if (!here) return;
        for (const src of [...kept.keys()].slice(0, Math.max(0, kept.size - READ))) if (!needs.some(([own]) => own === src)) kept.delete(src);
        again((n) => n + 1);
      },
      () => {}, // No connection: AVATAR-11.
    );
    return () => {
      here = false;
    };
  }, [key, ready]);
  return useMemo(() => {
    if (!ready) return shown.current?.dressed ?? null;
    if (shown.current?.key === key) return shown.current.dressed;
    const dressed = wardrobe.get(key) ?? dress(avatar, (name) => kept.get(avatarSheet(name))!, mail ? kept.get(mail)! : null);
    wardrobe.delete(key);
    wardrobe.set(key, dressed);
    if (wardrobe.size > KEEP) wardrobe.delete(wardrobe.keys().next().value!);
    shown.current = { key, dressed };
    return dressed;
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
