// The News Board's Updates, docs/design/news-board.md NEWS-8 and NEWS-9: newest first. Add a version
// only when the user asks, covering everything released since the last one. `date` is UTC; a second
// one on the same day adds to that day's. `book` is the library book that says more.

export interface UpdateLine {
  text: string;
  /** A book's id in library.ts. */
  book?: string;
}

export interface GameUpdate {
  /** YYYY-MM-DD, UTC. */
  date: string;
  lines: readonly UpdateLine[];
}

export const UPDATES: readonly GameUpdate[] = [
  {
    date: "2026-12-22",
    lines: [
      { text: "Town has a new look: every place has its own storefront, and a picture of the inside when you visit.", book: "town" },
      { text: "You and the townspeople now stand face to face. Their pages have tabs, and Talk tells you more about them." },
      { text: "The News Board has jobs. Help the townspeople for double Gold and a heart.", book: "jobs" },
      { text: "Relationships, under You, shows your hearts with everyone." },
      { text: "This Updates tab is where you'll find what's new from now on." },
    ],
  },
];

/** "December 22, 2026", whatever the phone's time zone. */
export const updateTitle = (date: string) => new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", month: "long", day: "numeric", year: "numeric" });
