import { useEffect, useState } from "react";

// Heights in points. See docs/specs/001-mobile-pwa.md, AC-14 and AC-15.
export type ViewportInfo = { inner: number; screen: number; safeBottom: number };

/** Reads the window height, the real screen height, and the bottom safe-area size. */
export function measureViewport(): ViewportInfo {
  // env() can only be read by letting the browser resolve it on a real element.
  const probe = document.createElement("div");
  probe.style.cssText = "position:fixed;visibility:hidden;padding-bottom:env(safe-area-inset-bottom)";
  document.body.appendChild(probe);
  const safeBottom = parseFloat(window.getComputedStyle(probe).paddingBottom) || 0;
  probe.remove();
  return {
    inner: Math.round(window.innerHeight),
    screen: Math.round(window.screen.height),
    safeBottom: Math.round(safeBottom),
  };
}

/** The current measurements, kept up to date as the window resizes or the phone rotates. */
export function useViewportInfo(): ViewportInfo {
  const [info, setInfo] = useState(measureViewport);

  useEffect(() => {
    const update = () => setInfo(measureViewport());
    window.addEventListener("resize", update);
    window.addEventListener("orientationchange", update);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("orientationchange", update);
    };
  }, []);

  return info;
}
