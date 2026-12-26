import { DEFAULT_AVATAR } from "@shared/avatar";
import type { Looks } from "@shared/types";
import { useEffect, useRef } from "react";
import { PORTRAIT, portrait, portraitNow } from "../avatarArt";

// A farmer from the shoulders up, wherever there's a picture of somebody: docs/ux/avatar.md (AVATAR-29).

export default function AvatarHead({ avatar = DEFAULT_AVATAR, armor = null, label, className = "" }: Partial<Looks> & { /** Who it is, when nothing beside it says so. */ label?: string; className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const key = JSON.stringify([avatar, armor]);
  useEffect(() => {
    let here = true;
    const show = (from: HTMLCanvasElement) => {
      const pen = here && canvas.current?.getContext("2d");
      if (!pen) return;
      pen.clearRect(0, 0, PORTRAIT, PORTRAIT);
      pen.drawImage(from, 0, 0);
    };
    const had = portraitNow(avatar, armor);
    if (had) show(had);
    else portrait(avatar, armor).then(show, () => {}); // No connection: AVATAR-11.
    return () => {
      here = false;
    };
  }, [key]);
  return <canvas ref={canvas} width={PORTRAIT} height={PORTRAIT} data-testid="avatar-head" {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })} className={`shrink-0 bg-peach-100 ${className}`} />;
}
