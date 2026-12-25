import type { Avatar } from "@shared/avatar";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { colorFarmer } from "../avatar";
import { AVATAR_PICTURES } from "../icons";

// The player's farmer in their colors, docs/ux/avatar.md (AVATAR-2, AVATAR-9).

/** The size of both pictures (scripts/make-avatar.py). */
export const AVATAR_SIZE = { width: 509, height: 899 };

interface Pixels {
  farmer: ImageData;
  parts: ImageData;
}
/** Read once and kept, so a new color shows at once (AVATAR-10). */
let kept: Pixels | null = null;

/** A picture's pixels, just as they are in the file. */
export async function pixelsOf(src: string, size: { width: number; height: number }): Promise<ImageData> {
  const image = new Image();
  image.src = src;
  await image.decode();
  const canvas = document.createElement("canvas");
  Object.assign(canvas, size);
  const pen = canvas.getContext("2d")!;
  pen.drawImage(image, 0, 0);
  return pen.getImageData(0, 0, size.width, size.height);
}

export default function AvatarPicture({ avatar, label, className = "" }: { avatar: Avatar; label: string; className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [pixels, setPixels] = useState(kept);
  useEffect(() => {
    if (pixels) return;
    let here = true;
    Promise.all([pixelsOf(AVATAR_PICTURES.farmer, AVATAR_SIZE), pixelsOf(AVATAR_PICTURES.parts, AVATAR_SIZE)]).then(
      ([farmer, parts]) => {
        kept = { farmer, parts };
        if (here) setPixels(kept);
      },
      () => {}, // No connection: an empty card, and the next visit tries again.
    );
    return () => {
      here = false;
    };
  }, [pixels]);
  useLayoutEffect(() => {
    if (!pixels) return;
    const { width, height } = AVATAR_SIZE;
    canvas.current!.getContext("2d")!.putImageData(new ImageData(colorFarmer(pixels.farmer.data, pixels.parts.data, avatar), width, height), 0, 0);
  }, [pixels, avatar]);
  return <canvas ref={canvas} role="img" aria-label={label} {...AVATAR_SIZE} className={className} />;
}
