import { useMediaQuery } from "./hooks/useMediaQuery";
import { isOn, onSwitch, useSwitch } from "./switches";

// Reduce Motion, docs/ux/misc.md MISC-29 and MISC-30, and DS-12: the phone's own setting, or the game's switch. Everything that
// moves asks here; the styles follow the class `calm` on the page (index.css).

const QUERY = "(prefers-reduced-motion: reduce)";
const phoneIsCalm = () => typeof window.matchMedia === "function" && window.matchMedia(QUERY).matches;

/** Whether to hold still, right now. */
export const calm = () => phoneIsCalm() || isOn("calm");

/** For Settings: what the phone says, and what the player chose. */
export const useReduceMotion = () => ({ phone: useMediaQuery(QUERY), chosen: useSwitch("calm") });

/** Keeps the class right from before the first draw. The answer stops it. */
export function startMotion(): () => void {
  const show = () => document.documentElement.classList.toggle("calm", calm());
  show();
  const list = typeof window.matchMedia === "function" ? window.matchMedia(QUERY) : null;
  list?.addEventListener("change", show);
  const stop = onSwitch(show);
  return () => {
    list?.removeEventListener("change", show);
    stop();
  };
}
