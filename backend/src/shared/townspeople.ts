// The townspeople in the town's order (TOWN-1), docs/design/town.md. Shared: the server picks who
// posts a job (docs/design/news-board.md) and the page shows them.
export const TOWNSPEOPLE = ["gill", "rocky", "petunia", "timber", "marnie", "bonnie", "walter", "daisy", "lola", "buddy", "paige"] as const;
export type Townsperson = (typeof TOWNSPEOPLE)[number];
