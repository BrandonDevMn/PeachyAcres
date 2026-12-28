# The library

Rule prefix: `LIBUI` · Code: `frontend/src/components/LibraryScreens.tsx`, `LibraryIcon.tsx`, the pages opened (`trail`) in `App.tsx` · What it
says: [design/library.md](../design/library.md)

- **LIBUI-1** Shelf Help opens with Paige's card (TOWNUI-2) and one of her greetings at random, then the search, then a picture tile for each
  section. No tabs and no Talk.
- **LIBUI-2** The search looks through every page's title and text, titles first, and says which section each result is in. While there's
  something in it, the results take the tiles' place. It shows the first `RESULTS_SHOWN` and says how many there are.
- **LIBUI-3** A section lists its pages with their pictures: Items by the Bag's categories, four to a row; Recipes by where they're made, each
  opening its item's page; How to play by its groups. With four groups or more, chips on one row choose one.
- **LIBUI-4** A page has its picture, title and section on top, then its line (LIB-15), then facts in a table, then its parts. The name of anything with a page is a
  link, in sentences and tables; ingredients, prices and what a thing makes are rows with pictures.
- **LIBUI-5** Back goes to the page before, links included, and the search, a list's chip and the scroll are as they were. Opening Shelf Help
  from The Crossroads starts with an empty search.
  *Why history here, when SHELL-6 has a fixed parent:* a wiki is read by following links.
- **LIBUI-9** A library icon looks like a button: outlined in terracotta like Auto (ACT-15), the book over the word "Library".
  *Why:* the book alone looked like a picture, not something to tap (the user, 2026-12-24).
- **LIBUI-6** A library icon (`LibraryIcon`, `menu-library`) opens a pop-up that only asks "Open in library?", with Yes and No. Yes opens its page,
  and Back from there returns to where the player was. In a battle it's the same, and Yes is running away (COMBAT-6); Back is then the
  place the fight was in.
- **LIBUI-7** Every game page has one on the right of its name, across from Back, and beside the small name too (SHELL-20). `libraryPages.ts` says
  which library page each opens (on a game's page the Rules button is in its place, LIBUI-11): a guide, or a shopkeeper's page at a shop. On a boss's stage of the mine and in its fight, it's the boss's own page. Solitaire, Dice and the Life Counter have theirs with no connection
  too. The library itself and an admin's pages have none, nor do signing in and setting up.
  *Why one place:* players always know where to look (the user, 2026-12-24).
- **LIBUI-11** Every game has a button, "Rules", that opens a pop-up with how to play: Slots, Blackjack, Hay There, Solitaire, Tug of War, Dig Site, Chop Chop, Golf, chess,
  carrom, poker, Mexican Train, Peachy Cart and Peachy Dash. The pop-up (`Rules.tsx`) scrolls inside itself (DS-21) and shows the words of the game's library page, so the two never disagree. Names in it aren't
  links. In Hay There it's only there between runs. Dice and the Life Counter are tools, not games, and keep the Library button.
- **LIBUI-10** A page opened at a part (LIB-16) starts scrolled to it, under the small title: Relationships at Hearts, the Updater at Updater and Share.
  Coming back to it with Back, it's where it was left.
- **LIBUI-8** (device) Pages scroll smoothly, a link in a sentence is easy to tap, and the library icon is clear at its size.

## Ideas / not now

- None yet.
