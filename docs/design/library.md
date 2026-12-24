# Library

Rule prefix: `LIB` · Code: `frontend/src/library.ts` (the books and Paige's words),
`components/LibraryScreens.tsx`

Shelf Help, run by Paige Turner, is where players look things up: how everything works, with the
real numbers. It's part of the page; the server isn't asked.

## Rules

- **LIB-1** Shelf Help shows Paige's card (TOWNUI-2) with one of her greetings at random; its Books tab is the
  shelf: "Every item" first, then a row for each book with its picture and one line.
- **LIB-2** The books, in order: Getting started, The seasons, Fishing, mining and foraging, Tools,
  The workbench, The kitchen, Smelters, The creamery, The aquarium, The bonfire,
  Delving and monsters (Swords and fighting without Beta features, MISC-18), Growing crops, Cows, chickens and dogs, Skills and levels, Monthly blessings, Who's who
  in Peachyville, The town goal and medals, Jobs and
  hearts, The casino, Solitaire, Guilds. A book is its own page, a card for
  each part, with Back to the shelf.
- **LIB-3** Books say everything, chances included, and nothing is held back for players who
  haven't found it yet (the user's choice). Every game number in them is read from `balance.ts` or
  the shared lists, never typed.
  *Why:* a changed number changes its book by itself. A changed *rule* doesn't: change its book in
  the same commit.
- **LIB-4** "Every item" lists every item in the Bag's order: picture, name, category, where it's
  from, what a tool does and costs, and who buys it for how much. A search box looks through all of
  it.

## Ideas / not now

- Hiding what a player hasn't found, as a collection to fill (offered and declined 2026-12-21).
