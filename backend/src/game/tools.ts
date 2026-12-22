import type { Tool } from "../shared/tools";
import type { RandomInt } from "./character";

// Gathering tools' dice, docs/design/gathering.md (GATHER-9). Pure: no I/O.

/** How many of the common find a go brings: 1 to the tool's die. A die of 1 isn't rolled. */
export const rollAmount = (randomInt: RandomInt, tool: Tool): number => (tool.findDie > 1 ? randomInt(tool.findDie) + 1 : 1);
