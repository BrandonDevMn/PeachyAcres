import { useState } from "react";
import { BACKDROPS } from "../icons";
import { useSeason } from "../season";

// The farm around the game wherever its frame doesn't fill the screen, docs/ux/app-shell.md SHELL-23 to SHELL-25.
// Frame.tsx draws it only then, so an upright phone never asks for the picture.

function Picture({ src }: { src: string }) {
  const [loaded, setLoaded] = useState(false);
  return (
    <img
      src={src}
      alt=""
      width={1888}
      height={1062}
      draggable={false}
      onLoad={() => setLoaded(true)}
      className={`h-full w-full object-cover brightness-90 transition-opacity duration-300 ${loaded ? "" : "opacity-0"}`}
    />
  );
}

export default function Backdrop() {
  const src = BACKDROPS[useSeason()];
  return (
    <div data-testid="backdrop" aria-hidden="true" className="pointer-events-none fixed inset-0">
      <Picture key={src} src={src} />
    </div>
  );
}
