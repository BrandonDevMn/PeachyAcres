// The townspeople in the town's order (TOWN-1), docs/design/town.md. Shared: the server picks who
// posts a job (docs/design/news-board.md) and the page shows them.
export const TOWNSPEOPLE = ["gill", "rocky", "petunia", "marnie", "bonnie", "walter", "daisy", "lola", "buddy", "paige"] as const;
export type Townsperson = (typeof TOWNSPEOPLE)[number];

/** Everyone in town: with the wizard and the clothier, who only sell, so they post no jobs and have no hearts (TOWN-2). */
export const RESIDENTS = TOWNSPEOPLE.flatMap((id): Resident[] => (id === "walter" ? [id, "brewce"] : id === "daisy" ? [id, "taylor"] : [id]));
export type Resident = Townsperson | "brewce" | "taylor";
