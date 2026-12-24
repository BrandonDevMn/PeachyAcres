// The News Board's Updates, docs/design/news-board.md NEWS-8 and NEWS-9: newest first. Add a version
// only when the user asks, covering everything released since the last one. `date` is UTC; a second
// one on the same day adds to that day's. `page` is the library page that says more.

export interface UpdateLine {
  text: string;
  /** A library page's id (LIB-11). */
  page?: string;
}

export interface GameUpdate {
  /** YYYY-MM-DD, UTC. */
  date: string;
  lines: readonly UpdateLine[];
}

export const UPDATES: readonly GameUpdate[] = [
  {
    date: "2026-12-23",
    lines: [
      { text: "Walter can build you a creamery. Load it with Milk and one more thing, and the next day you have Mayonnaise or Cheese. Yogurt needs Honey, which nobody has found yet.", page: "how:creamery" },
      { text: "Two new crops, Coffee Beans and Thistles, grow in every season but Winter. You now choose what to plant.", page: "how:farming" },
      { text: "Walter can build you a kitchen. Cook Scrambled Eggs, Cooked Fish and Coffee, then eat or drink from your Bag for health and energy.", page: "how:cooking" },
      { text: "Food works in a battle too: tap Item. Milk, Cheese and Yogurt count as food.", page: "how:cooking" },
      { text: "Smelters turn ore and Coal into ingots overnight, or Oak Wood into Coal.", page: "how:smelting" },
      { text: "Make your own Stone, Iron and Gold tools at a workbench.", page: "how:crafting" },
      { text: "Later stages have more to find, and one go can bring back several things. You can also go back to any stage you've cleared.", page: "how:stages" },
      { text: "The mine now gives raw ores and uncut jewels.", page: "how:mining" },
      { text: "Every skill now starts at a 60% chance instead of 50%.", page: "how:skills" },
      { text: "Two new games at The Lucky Peach: Solitaire, where every deal can be won, and Hay There, a flapping hen with a lot of hay to dodge.", page: "place:lola" },
      { text: "Walter Wall now runs Nailed It on his own, and buys your wood and woodland finds.", page: "person:walter" },
      { text: "Your farm in the menu now shows only the buildings you have. Visit Walter to see what else he can build." },
      { text: "Dice and a Life Counter for your tabletop games are under Miscellaneous." },
      { text: "Money is now called Peachies." },
    ],
  },
  {
    date: "2026-12-22",
    lines: [
      { text: "Kennels now hold 4 dogs, and one trough feeds them all. Every dog bed you built is now a whole kennel.", page: "how:dogs" },
      { text: "New building prices: your first barn costs 150 Oak Wood, Stone and Peachies. Kennels now take Stone too.", page: "how:animals" },
      { text: "Fishing, mining and foraging have stages. Each one you clear makes finds a little harder. How far can you get before the season ends?", page: "how:stages" },
      { text: "Tools wear out as you use them. Keep as many as you like, and pick which one to use.", page: "how:tools" },
      { text: "Harvesting a crop and running from a monster now cost energy.", page: "how:harvest" },
      { text: "The new Calendar shows this season's days, ripe crops and when your jobs run out." },
      { text: "You can have up to 4 farmers. Switch between them, or log out, in Settings." },
      { text: "Tap the pencil by a name or picture to change it, on Profile and your farm's page." },
      { text: "Town has a new look: every place has its own storefront, and a picture of the inside when you visit." },
      { text: "You and the townspeople now stand face to face. Their pages have tabs, and Talk tells you more about them." },
      { text: "The News Board has jobs. Help the townspeople for double Peachies and a heart.", page: "how:jobs" },
      { text: "Relationships, under You, shows your hearts with everyone." },
      { text: "This Updates tab is where you'll find what's new from now on." },
    ],
  },
];

/** "December 22, 2026", whatever the phone's time zone. */
export const updateTitle = (date: string) => new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", month: "long", day: "numeric", year: "numeric" });
