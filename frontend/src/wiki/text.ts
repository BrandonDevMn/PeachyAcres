import type { ItemId } from "@shared/items";
import { itemName } from "@shared/items";

// How a library page is written, docs/design/library.md. A name in double brackets is a link to that page:
// "[[item:trout]]" shows the page's own title, "[[item:trout|a Trout]]" other words.

/** LIB-5: the six sections, in their tiles' order. */
export const SECTIONS = ["how", "items", "recipes", "people", "places", "monsters"] as const;
export type SectionId = (typeof SECTIONS)[number];

/** Shown only with Beta features on (true) or only without them (false): LIB-12. */
interface Maybe {
  beta?: boolean;
}
export type Line = string | (Maybe & { text: string });
export interface Fact extends Maybe {
  label: string;
  value: string;
}
/** A row that opens another page: its picture, its name and a note. */
export interface Row {
  id: string;
  note?: string;
}
export interface Part extends Maybe {
  /** LIB-16: for opening a page at this part, as "how:jobs#hearts". Like a page's id, it never changes. */
  id?: string;
  title?: string;
  lines?: readonly Line[];
  rows?: readonly Row[];
  table?: { head: readonly string[]; rows: readonly (readonly string[])[] };
}
export interface WikiPage extends Maybe {
  /** LIB-11: never changes: links and library icons all over the game use it. */
  id: string;
  section: Exclude<SectionId, "recipes">;
  /** What it's listed under in its section. */
  group: string;
  title: string;
  /** One line under the title in lists. */
  about: string;
  icon: string;
  /** LIB-15: a line about it, for fun. */
  line?: string;
  facts: readonly Fact[];
  parts: readonly Part[];
}

export const lineText = (line: Line): string => (typeof line === "string" ? line : line.text);

/** "2 Oak Wood", linked. */
export const amount = (id: ItemId, n: number) => `${n.toLocaleString("en-US")} [[item:${id}|${id === "gold" && n === 1 ? "Peachy" : itemName(id)}]]`;

/** "a", "a and b", "a, b and c". */
export const listed = (parts: readonly string[]) => (parts.length < 2 ? parts.join("") : `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`);

/** "2 Oak Wood and 3 Stone", each a link. */
export const costText = (cost: Partial<Record<ItemId, number>>) => listed(Object.entries(cost).map(([id, n]) => amount(id as ItemId, n)));

export const num = (x: number) => x.toLocaleString("en-US");
/** At most `places` decimals, and no more than it needs. */
export const upTo = (x: number, places: number) => String(Number(x.toFixed(places)));

export interface Piece {
  text: string;
  to?: string;
}
/** A line in pieces, its links apart. `titleOf` gives a page's title. */
export function pieces(text: string, titleOf: (id: string) => string): Piece[] {
  return text
    .split(/(\[\[[^\]]+\]\])/)
    .filter(Boolean)
    .map((part) => {
      const link = /^\[\[([^|\]]+)(?:\|([^\]]+))?\]\]$/.exec(part);
      return link ? { text: link[2] ?? titleOf(link[1]!), to: link[1]! } : { text: part };
    });
}
