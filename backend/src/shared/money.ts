// Money, docs/design/items.md (ITEM-6). Its id is still "gold": every farm's money is saved under it, and
// old pages read it. Only the words are Peachies.

/** "1 Peachy", "2 Peachies", "1,000 Peachies". */
export const peachies = (n: number): string => `${n.toLocaleString("en-US")} ${peachyWord(n)}`;

/** The word alone, for where the number is said another way ("3 more Peachies"). */
export const peachyWord = (n: number): string => (n === 1 ? "Peachy" : "Peachies");
