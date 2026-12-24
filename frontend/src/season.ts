import { useSyncExternalStore } from "react";
import type { Month } from "@shared/types";
import { BACKDROPS } from "./icons";
import { readPhone, writePhone } from "./phoneStore";

// SHELL-24 (docs/ux/app-shell.md): the season last shown on this device, for the farm behind the game before a farmer is known.

const KEY = "season";
const listeners = new Set<() => void>();
const season = (): Month => {
  const kept = readPhone<Month>(KEY);
  return typeof kept === "string" && Object.hasOwn(BACKDROPS, kept) ? kept : "sprong";
};

export function showSeason(month: Month): void {
  writePhone(KEY, month);
  listeners.forEach((tell) => tell());
}

const listen = (tell: () => void) => {
  listeners.add(tell);
  return () => void listeners.delete(tell);
};
export const useSeason = (): Month => useSyncExternalStore(listen, season);
