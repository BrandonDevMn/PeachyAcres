# Library

Rule prefix: `LIB` · Numbers: `balance.workedOut` · Code: `frontend/src/library.ts` (every page, the sections, the search), `src/wiki/` (`guides.ts` is How to play; `items.ts`,
`recipes.ts`, `town.ts` and `farm.ts` make the rest from the shared lists; `text.ts` is how a page is written), `src/paige.ts` (Paige's words) ·
Screens: [ux/library.md](../ux/library.md)

Shelf Help, run by Paige Turner, is the game's own wikipedia: it teaches players how to play, with every percentage, die, recipe and
townsperson. It's part of the game's files; the server isn't asked.

## Rules

- **LIB-3** Pages say everything, chances included, and nothing is held back for players who
  haven't found it yet (the user's choice). Every game number in them is read from `balance.ts` or
  the shared lists, never typed.
  *Why:* a changed number changes its page by itself. A changed *rule* doesn't: change its page in
  the same commit.
- **LIB-5** Shelf Help is a wiki: small pages in six sections. How to play, Items, Recipes, People, Places, Monsters.
- **LIB-6** Every item, animal, townsperson, place and monster in the game has a page, made from the shared lists where there is one, and
  so do the player's own pages (Todos, Profile, Relationships, Mailbox, Calendar), under Places. Animals are under Items. A test fails if one is missing.
  Medals share one, since their tiers have no top (ITEM-1).
- **LIB-7** An item's page says what it is and does, each way to get it with its odds, who sells and buys it for how much, its recipe and
  where it's made, and everything it's used in. A recipe goes one step at a time: each ingredient links to its own page.
  *Why no list down to the raw materials:* the user's choice (2026-12-24): a Diamond Pickaxe leads to the Diamond, then the uncut one, then the mine.
- **LIB-8** A person's page: who they are (their bio), their place, what they sell, buy and build, with prices. A place's page: who or what is
  there, and what it's for. A monster's page: where it is, its health, bonuses, every move with its damage and recharge, and its drop.
  A boss's also says who it's a fair fight for (LIB-13).
- **LIB-9** How to play is written pages, one subject each, in groups: Your first days, Getting around, Fishing, Mining and foraging, Farming, Animals,
  Making things, Fighting, Town, Games. Each explains how the thing works in full: every roll in order, the die, every bonus and limit,
  and a worked example.
  *Why:* math first, as much as there is. Players who are bored stop reading (the user's choice, 2026-12-24).
- **LIB-14** Pages give the facts of earning, never the sums: what a thing costs, how long it takes and what it sells for, but not what it earns,
  when it pays for itself or whether it's worth it.
  *Why:* players do that math on their own (the user, 2026-12-24). The math in LIB-9 is how a roll works.
- **LIB-10** Pages use game terms only, never how the app is built, and are the same for everyone, never the player's own numbers. So all of
  it works offline (OFF-1).
- **LIB-11** Every page has an id that never changes ("how:fishing", "item:trout", "person:gill", "place:pond", "monster:lichard"). Every link
  and library icon points at a page that exists (a test fails otherwise).
  *Why:* over time, places all over the game link here instead of explaining percentages and rules themselves (the user, 2026-12-24).
- **LIB-16** A page can be opened at one of its parts ("how:jobs#hearts"). A part's id never changes either.
- **LIB-12** Without Beta features, Delving's pages and the Mini games one, their links and search results aren't there (MISC-18). Its items keep their pages, which say they
  can't be found for now.
- **LIB-15** Every item, animal and monster's page starts with one line about it, for fun (`src/wiki/lines.ts`; Claude's words, approved by the
  user). A tool's is its kind's line and its material's together. The crops keep the lines in `shared/crops.ts`. A test fails if one is missing.
  None states a rule or a number, or speaks for a townsperson.
- **LIB-13** Odds that nothing in the game holds, only playing it shows, are `balance.workedOut`: the levels and gear each boss is made for
  and how often they win (BOSS-5). Tests play them again and fail when one stops being true.

(LIB-1, LIB-2 and LIB-4 are retired: the shelf of books and its item list.)

## Ideas / not now

- The twelve closed seasonal places, the lists of pictures and names, and the slots' reels (declined 2026-12-24).
- Tables of earnings, payback times and catches to finish a set, and Blackjack's odds (declined 2026-12-24, LIB-14).
- The player's own chances beside the rules (offered and declined 2026-12-24).
