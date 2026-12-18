// Pure crop rules from docs/specs/001-farming.md. No I/O: "now" is always passed in.
// Starter values are placeholders until the spec is approved.

export type CropId = "radish" | "carrot" | "potato";

export interface Crop {
  id: CropId;
  name: string;
  growSeconds: number;
  yield: number;
  sellPrice: number;
}

export const CROPS: Record<CropId, Crop> = {
  radish: { id: "radish", name: "Radish", growSeconds: 5 * 60, yield: 1, sellPrice: 10 },
  carrot: { id: "carrot", name: "Carrot", growSeconds: 30 * 60, yield: 1, sellPrice: 40 },
  potato: { id: "potato", name: "Potato", growSeconds: 2 * 60 * 60, yield: 1, sellPrice: 130 },
};

export function isCropId(value: string): value is CropId {
  return Object.hasOwn(CROPS, value);
}

/** Timestamp (ms) at which a crop planted at `plantedAtMs` becomes ready. */
export function readyAt(plantedAtMs: number, cropId: CropId): number {
  return plantedAtMs + CROPS[cropId].growSeconds * 1000;
}

/** A crop is ready at exactly its grow time, not before. */
export function isReady(plantedAtMs: number, cropId: CropId, nowMs: number): boolean {
  return nowMs >= readyAt(plantedAtMs, cropId);
}

/** Whole seconds left until ready, rounded up, never negative. */
export function secondsRemaining(plantedAtMs: number, cropId: CropId, nowMs: number): number {
  return Math.max(0, Math.ceil((readyAt(plantedAtMs, cropId) - nowMs) / 1000));
}
