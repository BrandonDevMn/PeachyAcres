import { type BagItemId, medalOf } from "./items";
import { toolInfo } from "./tools";

// Throwing away, docs/design/items.md (ITEM-7): anything but Peachies, medals and Trusty tools.

export const canThrowAway = (id: BagItemId): boolean => id !== "gold" && medalOf(id) === null && !toolInfo(id)?.lasting;
