import { readPhone, writePhone } from "./phoneStore";

// The screen stays awake while the game is on it, docs/ux/misc.md (MISC-9, MISC-10). The phone lets go of the lock by
// itself whenever the game leaves the screen, and can say no (Low Power Mode, or iOS before 18.4): then it sleeps as usual.

const KEY = "stay-awake";

/** Whether this phone knows how at all. */
export const canStayAwake = (): boolean => "wakeLock" in navigator;
/** MISC-10: on until it's switched off. */
export const wantsAwake = (): boolean => readPhone<boolean>(KEY) !== false;

let running = false;
let asking = false;
let lock: WakeLockSentinel | null = null;

const wanted = () => running && wantsAwake() && document.visibilityState === "visible";
const letGo = () => {
  const had = lock;
  lock = null;
  had?.release().catch(() => {});
};

async function hold(): Promise<void> {
  if (asking || (lock && !lock.released) || !canStayAwake() || !wanted()) return;
  asking = true;
  try {
    lock = await navigator.wakeLock.request("screen");
    if (!wanted()) letGo(); // switched off or put away while it was asking
  } catch {
    // Not now. The next tap asks again.
  } finally {
    asking = false;
  }
}

/** Starts it for as long as the game runs; the answer stops it. */
export function startAwake(): () => void {
  running = true;
  const ask = () => void hold();
  ask();
  document.addEventListener("visibilitychange", ask);
  // iOS can refuse right after coming back from the Home Screen (WebKit bug 255363): a tap is always a good time.
  document.addEventListener("click", ask, true);
  return () => {
    running = false;
    document.removeEventListener("visibilitychange", ask);
    document.removeEventListener("click", ask, true);
    letGo();
  };
}

/** MISC-10: the switch in Settings; it works at once. */
export function setAwake(on: boolean): void {
  writePhone(KEY, on);
  if (on) void hold();
  else letGo();
}
