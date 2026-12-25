import { isOn, onSwitch } from "./switches";

// Reduce motion, docs/ux/misc.md MISC-29, and DS-12: the game's own switch, and nothing else (the phone's setting is ignored).
// Everything that moves asks here; the styles follow the class `calm` on the page (index.css).

/** Whether to hold still, right now. */
export const calm = () => isOn("calm");

/** Keeps the class right from before the first draw. The answer stops it. */
export function startMotion(): () => void {
  const show = () => void document.documentElement.classList.toggle("calm", calm());
  show();
  return onSwitch(show);
}
