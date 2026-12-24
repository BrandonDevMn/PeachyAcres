import { useState } from "react";
import { useMediaQuery } from "../hooks/useMediaQuery";
import { BACKDROPS } from "../icons";
import { useSeason } from "../season";

// The farm behind the game on an iPad or a computer, docs/ux/app-shell.md SHELL-23 to SHELL-25.

/** Never true on a phone, upright or sideways, so phones never ask for the picture. */
export const ROOMY_QUERY = "(min-width: 700px) and (min-height: 601px)";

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
  const roomy = useMediaQuery(ROOMY_QUERY);
  const src = BACKDROPS[useSeason()];
  if (!roomy) return null;
  return (
    <div data-testid="backdrop" aria-hidden="true" className="pointer-events-none fixed inset-0">
      <Picture key={src} src={src} />
    </div>
  );
}
