import { balance } from "../shared/balance";
import type { CraftCost } from "../shared/types";
import { partsOf } from "./crafting";

// Alchemy stands, docs/design/alchemy.md. Pure: no I/O. When a brew is ready is the smelters' rule (isReady in smelting.ts).

/** ALCH-1: stand N's cost: the first's, doubled for each one before it. */
export const standCost = (n: number): CraftCost => Object.fromEntries(partsOf(balance.alchemy.firstCost).map(([id, each]) => [id, each * 2 ** (Math.max(1, n) - 1)]));
