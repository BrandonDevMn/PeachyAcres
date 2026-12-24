import { useSyncExternalStore } from "react";
import { readPhone, writePhone } from "./phoneStore";

// The switches in Settings that start off, docs/ux/misc.md: kept on this phone, for every farmer on it.

export type SwitchId = "beta" | "sounds" | "music" | "offline" | "calm";

const listeners = new Set<() => void>();
const key = (id: SwitchId) => `switch-${id}`;

export const isOn = (id: SwitchId): boolean => readPhone<boolean>(key(id)) === true;

export function setOn(id: SwitchId, on: boolean): void {
  writePhone(key(id), on ? true : null);
  for (const tell of [...listeners]) tell();
}

/** Hears every change; the answer stops it. */
export function onSwitch(tell: () => void): () => void {
  listeners.add(tell);
  return () => void listeners.delete(tell);
}

export const useSwitch = (id: SwitchId): boolean => useSyncExternalStore(onSwitch, () => isOn(id));
