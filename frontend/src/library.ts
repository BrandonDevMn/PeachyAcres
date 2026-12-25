import { itemName } from "@shared/items";
import { menuIcon } from "./icons";
import { CATEGORIES, CATEGORY_NAME } from "./itemInfo";
import { ANIMAL_PAGES, OWN_PAGES } from "./wiki/farm";
import { GUIDES, GUIDE_GROUPS } from "./wiki/guides";
import { ITEM_PAGES } from "./wiki/items";
import { BETA_LINES, lineFor } from "./wiki/lines";
import { RECIPES } from "./wiki/recipes";
import { type Fact, type Line, type Part, SECTIONS, type SectionId, type WikiPage, lineText, pieces } from "./wiki/text";
import { MONSTER_PAGES, PEOPLE_PAGES, PLACE_PAGES } from "./wiki/town";

// Shelf Help's pages, docs/design/library.md: every one, what's in each section, and the search. It's all part of the
// game's own files, so it works with no connection (OFF-1).

export { PAIGE } from "./paige";
export { SECTIONS, type SectionId, type WikiPage };

export const ALL_PAGES: readonly WikiPage[] = [...GUIDES, ...ITEM_PAGES, ...ANIMAL_PAGES, ...PEOPLE_PAGES, ...PLACE_PAGES, ...OWN_PAGES, ...MONSTER_PAGES].map((p) => ({ ...p, line: lineFor(p.id) }));
const BY_ID = new Map(ALL_PAGES.map((p) => [p.id, p]));
/** LIB-16: "how:jobs#hearts" is a page and one of its parts. */
export const splitPart = (to: string): { id: string; part?: string } => {
  const [id, part] = to.split("#");
  return { id: id!, part };
};
export const titleOf = (to: string): string => BY_ID.get(splitPart(to).id)?.title ?? to;

/** LIB-12: a page without what Beta features hide, or null when it's hidden itself. */
export function pageFor(id: string, beta: boolean): WikiPage | null {
  const page = BY_ID.get(id);
  if (!page || (page.beta && !beta)) return null;
  const here = (x: { beta?: boolean }) => x.beta === undefined || x.beta === beta;
  const shown = (l: Line) => typeof l === "string" || here(l);
  const facts: Fact[] = page.facts.filter(here);
  const parts: Part[] = page.parts.filter(here).map((p) => ({ ...p, lines: p.lines?.filter(shown), rows: p.rows?.filter((r) => isOpen(r.id, beta)) }));
  const line = beta || !BETA_LINES.includes(id) ? page.line : undefined;
  return { ...page, line, facts, parts };
}
/** Whether a link to a page works. */
export const isOpen = (id: string, beta: boolean): boolean => {
  const page = BY_ID.get(id);
  return !!page && (beta || !page.beta);
};

export const SECTION: Record<SectionId, { title: string; about: string; icon: string }> = {
  how: { title: "How to play", about: "Every rule and roll", icon: menuIcon("lib-how-to-play") },
  items: { title: "Items", about: "What it's for, where it's from", icon: menuIcon("lib-items") },
  recipes: { title: "Recipes", about: "Everything you can make", icon: menuIcon("lib-recipes") },
  people: { title: "People", about: "Who buys, sells and builds", icon: menuIcon("lib-people") },
  places: { title: "Places", about: "The town, the wilds, your farm", icon: menuIcon("lib-places") },
  monsters: { title: "Monsters", about: "Health, moves and drops", icon: menuIcon("lib-monsters") },
};

/** A page as a list shows it. */
export interface Entry {
  id: string;
  title: string;
  about: string;
  icon: string;
}
export interface Group {
  name: string;
  entries: Entry[];
}
const MADE_AT = { workbench: "At the workbench", kitchen: "In the kitchen", smelters: "In a smelter", creamery: "In a creamery", alchemy: "On an alchemy stand", "magic-table": "At the magic table" } as const;
const ITEM_GROUPS = ["Money", ...CATEGORIES.map((c) => CATEGORY_NAME[c])];

/** LIBUI-3: a section's pages in their groups; empty groups are left out. */
export function groupsOf(section: SectionId, beta: boolean): Group[] {
  if (section === "recipes")
    return (Object.keys(MADE_AT) as (keyof typeof MADE_AT)[]).map((at) => ({
      name: MADE_AT[at],
      entries: RECIPES.filter((r) => r.at === at).map((r) => ({
        id: `item:${r.makes}`,
        title: itemName(r.makes),
        about: Object.entries(r.needs).map(([id, n]) => `${n} ${itemName(id as typeof r.makes)}`).join(", "),
        icon: BY_ID.get(`item:${r.makes}`)!.icon,
      })),
    }));
  const pages = ALL_PAGES.filter((p) => p.section === section && (beta || !p.beta));
  const names = section === "how" ? GUIDE_GROUPS : section === "items" ? ITEM_GROUPS : [...new Set(pages.map((p) => p.group))];
  return names.map((name) => ({ name, entries: pages.filter((p) => p.group === name) })).filter((g) => g.entries.length > 0);
}

/** Everything a page says, without its links: for the search, and the tests. */
export function wordsOf(page: WikiPage): string {
  const say = (s: string) => pieces(s, titleOf).map((p) => p.text).join("");
  return [
    page.line ?? "",
    ...page.facts.map((f) => `${f.label}: ${say(f.value)}`),
    ...page.parts.flatMap((p) => [
      p.title ?? "",
      ...(p.lines ?? []).map((l) => say(lineText(l)).replace(/^- /, "")),
      ...(p.rows ?? []).map((r) => `${titleOf(r.id)} ${r.note ?? ""}`),
      ...(p.table ? [p.table.head.join(" "), ...p.table.rows.map((r) => r.map(say).join(" "))] : []),
    ]),
  ]
    .filter(Boolean)
    .join("\n");
}

interface Indexed {
  page: WikiPage;
  title: string;
  words: string;
}
const indexes = new Map<boolean, Indexed[]>();
const indexFor = (beta: boolean) => {
  if (!indexes.has(beta))
    indexes.set(
      beta,
      ALL_PAGES.map((p) => pageFor(p.id, beta))
        .filter((p) => p !== null)
        .map((page) => ({ page, title: page.title.toLowerCase(), words: `${page.title}\n${page.about}\n${wordsOf(page)}`.toLowerCase() })),
    );
  return indexes.get(beta)!;
};
/** The most results shown at once. */
export const RESULTS_SHOWN = 40;

/** LIBUI-2: pages with every word typed: those with it in their title first, and of those the ones that start with it. */
export function search(query: string, beta: boolean): WikiPage[] {
  const typed = query.trim().toLowerCase();
  const wanted = typed.split(/\s+/).filter(Boolean);
  if (wanted.length === 0) return [];
  const has = (text: string) => wanted.every((w) => text.includes(w));
  const rank = (i: Indexed) => (i.title === typed ? 0 : i.title.startsWith(typed) ? 1 : has(i.title) ? 2 : 3);
  return indexFor(beta)
    .filter((i) => has(i.words))
    .map((i) => ({ page: i.page, at: rank(i) }))
    .sort((a, b) => a.at - b.at)
    .map((r) => r.page);
}
