// The townspeople in the town's order (TOWN-1), docs/design/town.md. Shared: the server picks who
// posts a job (docs/design/news-board.md) and the page shows them.
export const TOWNSPEOPLE = ["gill", "rocky", "petunia", "marnie", "bonnie", "walter", "daisy", "lola", "buddy", "paige"] as const;
export type Townsperson = (typeof TOWNSPEOPLE)[number];

/** Everyone in town: with the wizard, who only sells, so he posts no jobs and has no hearts (TOWN-2). */
export const RESIDENTS = [...TOWNSPEOPLE.slice(0, TOWNSPEOPLE.indexOf("walter") + 1), "brewce", ...TOWNSPEOPLE.slice(TOWNSPEOPLE.indexOf("walter") + 1)] as readonly Resident[];
export type Resident = Townsperson | "brewce";
