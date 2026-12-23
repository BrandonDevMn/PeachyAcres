import type { EnemyId } from "../shared/types";
import { ENEMIES } from "./battle";
import type { RandomInt } from "./character";

// Delving, docs/design/delving.md. Pure: no I/O. What a level holds is in shared/delving.ts.

const IDS = Object.keys(ENEMIES) as EnemyId[];

/** DELVE-3: any of the monsters, each as likely. */
export const pickMonster = (r: RandomInt): EnemyId => IDS[r(IDS.length)]!;

/** DELVE-2: the deepest level a farm can fight at, one past the deepest it has won at. */
export const deepestOf = (cleared: number): number => cleared + 1;

/** DELVE-5: the level asked for (none means the deepest), or why not. */
export function levelAsked(asked: unknown, deepest: number): number | "bad" | "locked" {
  if (asked === undefined) return deepest;
  if (!Number.isSafeInteger(asked) || (asked as number) < 1) return "bad";
  return (asked as number) > deepest ? "locked" : (asked as number);
}
