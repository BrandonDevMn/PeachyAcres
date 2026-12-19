import type { FieldSlot } from "@shared/types";
import { countsOf } from "../../src/home";

// Spec 044: what GET /api/v1/me/plots answers for a farm whose only plot holds these slots.
export function plotsOf(slots: readonly FieldSlot[], nextPrice = 250) {
  return { plots: [{ plot: 1, ...countsOf(slots) }], nextPrice };
}
