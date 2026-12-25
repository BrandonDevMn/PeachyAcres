import type { Avatar } from "@shared/avatar";
import type { InventoryItem } from "@shared/items";
import { useLayoutEffect, useRef } from "react";
import { draw, useDressed } from "../avatarArt";
import { FRAME } from "../avatarLook";

// The player's farmer standing in their outfit, docs/ux/avatar.md (AVATAR-2).

export default function AvatarPicture({ avatar, armor, label, className = "" }: { avatar: Avatar; armor: InventoryItem["itemId"] | null; label: string; className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const dressed = useDressed(avatar, armor);
  useLayoutEffect(() => {
    if (dressed) draw(canvas.current, [dressed.still, dressed.eyes]);
  }, [dressed]);
  return <canvas ref={canvas} role="img" aria-label={label} {...FRAME} className={className} />;
}
