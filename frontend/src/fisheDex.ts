import type { FishId } from "@shared/fish";
import { known, remember } from "./known";

// The Fishe-dex's fish on this phone, docs/ux/fishe-dex.md: every one they've ever had (FISH-10), as last read, kept up by the answers.

/** Fired on window with a FishId: the first of it they've had, to show now (DEX-6). */
export const FIRST_FISH_EVENT = "peachy:first-fish";

/** Before the first read there's nothing to add to: the read will have them. */
export function nowHad(fish: readonly FishId[]): void {
  const had = known<FishId[]>("fish");
  if (had) remember("fish", [...new Set([...had, ...fish])]);
}

export function showFirst(fish: FishId): void {
  window.dispatchEvent(new CustomEvent(FIRST_FISH_EVENT, { detail: fish }));
}
