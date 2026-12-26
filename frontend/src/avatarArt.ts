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
async function read(src: string, { width, height }: Size): Promise<Picture> {
  const had = kept.get(src);
  if (had) {
    kept.delete(src);
    kept.set(src, had);
    return had;
  }
  const image = new Image();
  image.src = src;
  await image.decode();
  const canvas = document.createElement("canvas");
  Object.assign(canvas, { width, height });
  const pen = canvas.getContext("2d", { willReadFrequently: true })!;
  pen.drawImage(image, 0, 0);
  const picture = { width, height, data: pen.getImageData(0, 0, width, height).data };
  kept.set(src, picture);
  for (const old of [...kept.keys()].slice(0, Math.max(0, kept.size - READ))) kept.delete(old);
  return picture;
}

/** What an outfit is drawn from: its sheets, and the armor's picture. */
function needsOf(avatar: Avatar, armor: InventoryItem["itemId"] | null) {
  const mail = avatar.showArmor && armor ? itemIcon(armor) : null;
  return { mail, key: JSON.stringify([avatar, mail]), needs: [...[...sheetsOf(avatar)].map(([name, size]) => [avatarSheet(name), size] as const), ...(mail ? [[mail, ICON] as const] : [])] };
}

/** Reads all it needs and dresses it, whatever else is being read and let go of meanwhile. */
async function dressUp(avatar: Avatar, armor: InventoryItem["itemId"] | null): Promise<Dressed> {
  const { mail, needs } = needsOf(avatar, armor);
  const sheets = new Map(await Promise.all(needs.map(async ([src, size]) => [src, await read(src, size)] as const)));
  return dress(avatar, (name) => sheets.get(avatarSheet(name))!, mail ? sheets.get(mail)! : null);
}

/** The armor in use, or null: AVATAR-20. */
export function useWornArmor(items: readonly InventoryItem[] | null | undefined): InventoryItem["itemId"] | null {
  return (inUse("armor", useMyTools(items))?.itemId as InventoryItem["itemId"] | undefined) ?? null;
}

/** The last few dressed: the player's shows in more than one place, and a shopkeeper's on every visit. */
const wardrobe = new Map<string, Dressed>();
const KEEP = 4;
function keep(key: string, dressed: Dressed): void {
  wardrobe.delete(key);
  wardrobe.set(key, dressed);
  if (wardrobe.size > KEEP) wardrobe.delete(wardrobe.keys().next().value!);
}

/** The avatar dressed. Null until its pictures are in; then the last one that could be, so nothing flashes while a new hat loads. */
export function useDressed(avatar: Avatar, armor: InventoryItem["itemId"] | null): Dressed | null {
  const { mail, key, needs } = useMemo(() => needsOf(avatar, armor), [JSON.stringify(avatar), armor]);
  const shown = useRef<{ key: string; dressed: Dressed } | null>(null);
  // Once dressed, the sheets aren't needed any more.
  const ready = shown.current?.key === key || wardrobe.has(key) || needs.every(([src]) => kept.has(src));
  const [, again] = useState(0);
  useEffect(() => {
    if (ready) return;
    let here = true;
    dressUp(avatar, armor).then(
      (dressed) => {
        if (!here) return;
        keep(key, dressed);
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
    keep(key, dressed);
    shown.current = { key, dressed };
    return dressed;
  }, [key, ready]);
}

/** A square of the frame, by its left, its top and its width. */
export interface View {
  x: number;
  y: number;
  width: number;
}
/** AVATAR-29: from the shoulders up, with the hair or the hat just inside. */
export function headView({ still }: Pick<Dressed, "still">): View {
  const first = still.data.findIndex((v, i) => i % 4 === 3 && v > 127);
  const y = Math.max(0, Math.floor(Math.max(0, first) / 4 / still.width) - 24);
  const width = Math.min(FRAME.width, SHOULDERS - y);
  return { x: Math.min(Math.max(0, HEAD - width / 2), FRAME.width - width), y, width };
}
const SHOULDERS = 765;
const HEAD = 345;

/** A portrait's canvas, sharp at 96 points on a phone. */
export const PORTRAIT = 288;
/** AVATAR-29: portraits already drawn, small enough to keep a whole guild's. One is drawn at a time, or a long list would stop the page. */
const portraits = new Map<string, HTMLCanvasElement>();
const PORTRAITS = 60;
let queue: Promise<unknown> = Promise.resolve();
export const portraitNow = (avatar: Avatar, armor: InventoryItem["itemId"] | null) => portraits.get(needsOf(avatar, armor).key) ?? null;
export function portrait(avatar: Avatar, armor: InventoryItem["itemId"] | null): Promise<HTMLCanvasElement> {
  const { key } = needsOf(avatar, armor);
  const next = queue.then(async () => {
    const had = portraits.get(key);
    if (had) return had;
    const dressed = wardrobe.get(key) ?? (await dressUp(avatar, armor));
    const canvas = document.createElement("canvas");
    Object.assign(canvas, { width: PORTRAIT, height: PORTRAIT });
    draw(canvas, [dressed.still, dressed.eyes], headView(dressed));
    portraits.set(key, canvas);
    if (portraits.size > PORTRAITS) portraits.delete(portraits.keys().next().value!);
    return canvas;
  });
  queue = next.catch(() => {});
  return next;
}

/** Draws pieces on a canvas that shows the whole frame, or one part of it, whatever its size. */
export function draw(canvas: HTMLCanvasElement | null, pieces: readonly (Picture | Placed | null)[], view: View = { x: 0, y: 0, width: FRAME.width }): void {
  const pen = canvas?.getContext("2d");
  if (!canvas || !pen) return;
  pen.clearRect(0, 0, canvas.width, canvas.height);
  pen.imageSmoothingQuality = "high";
  const scale = canvas.width / view.width;
  for (const piece of pieces) {
    if (!piece) continue;
    const { picture, x, y } = "picture" in piece ? piece : { picture: piece, x: 0, y: 0 };
    const own = document.createElement("canvas");
    Object.assign(own, { width: picture.width, height: picture.height });
    own.getContext("2d")!.putImageData(new ImageData(picture.data as Uint8ClampedArray<ArrayBuffer>, picture.width, picture.height), 0, 0);
    pen.drawImage(own, (x - view.x) * scale, (y - view.y) * scale, picture.width * scale, picture.height * scale);
  }
}
