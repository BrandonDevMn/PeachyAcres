# Codebase map

Rule prefix: none (a map, not rules) · Rules: [`CLAUDE.md`](../../CLAUDE.md), [`backend.md`](backend.md)

Where things live and the patterns new code should copy.

## Layout

```
backend/                 Hono API on Cloudflare Workers, D1 via Drizzle
  migrations/            SQL, applied in order (on live by the deploy: deploy.md)
  src/index.ts           createApp(now, randomInt, limiters, battleInt): every route is mounted here
  src/auth/              passkeys (SimpleWebAuthn), sessions (sliding 1-year cookie), rules
  src/db/schema.ts       Drizzle tables (mirror the migrations)
  src/game/              PURE rules, no I/O: prices, dice, growth, costs
  src/routes/            one file per area; they call src/game and write with D1 batches
  src/shared/            types and lists used by BOTH sides (frontend imports via @shared)
  src/http/              apiError, rate limits, same-site (Origin) check
  tests/game, tests/routes   Vitest in the Workers runtime with a real local D1
frontend/                React + Vite + Tailwind v4 PWA
  src/App.tsx            the app: status, pages, tabs, and every page's content switch
  src/menus.ts           Page type, PAGES (name, icon, parent = where Back goes), BACK_TO, TOWN_BIOS
  src/components/AppShell.tsx   top bar, footer and the launcher; App passes its sections
  src/api.ts             every call to the server (apiFetch adds X-Peachy-Build)
  src/icons.ts           every icon id; ALL_ICONS must match public/icons exactly (a test checks)
  src/components/        screens and pieces (MenuItemRow, Sheet, ConfirmDialog, NameField, …)
  src/merchants.ts, community.ts, carpenter.ts   townspeople's words (the user's, verbatim)
  src/components/TownPage.tsx   every townsperson's page: the card, the tabs, Talk
  src/itemInfo.ts        Bag categories, "where it comes from", who buys it
  src/library.ts, src/wiki/   Shelf Help: guides.ts is written, the other pages make themselves from the shared lists
  art/pixel/<id>.png     48×48 source art → scripts/make-pixel-icons.py → public/icons/
  tests/                 Vitest + Testing Library; fake servers per test file
docs/INDEX.md            every reference doc, one line each: start here
docs/design/ ux/ tech/   the reference docs: how the game works, looks, and is built
docs/changes/            proposals in flight (deleted when built)
docs/issues/             open problems spanning sessions
docs/art/                the artist brief, sheets and reference pictures
```

## Patterns to copy

- **A new feature** = a change file in `docs/changes/` (Draft → user approves), pure rules in
  `backend/src/game/`, numbers in `backend/src/shared/balance.ts`, a route file, shared types in
  `backend/src/shared/types.ts` (additive only), a migration if needed, API calls in
  `frontend/src/api.ts`, a page in `menus.ts` (with a parent if it's a deep page) + `App.tsx`
  (and a tile in `launcherSections()` if the launcher opens it), and tests on both sides
  named after the system (`design/fishing.md` → `fishing.test.ts(x)`) that cite rule IDs.
- **Showing or picking items** is always `Inventory.tsx` ([inventory.md](../ux/inventory.md)): give it the items, and `onPick` in a pop-up
  or `card` on a page. A new fact about items goes in `src/inventory.ts` and `ItemCard.tsx`.
- **Explaining a rule or a chance** is the library's job: write it in `src/wiki/guides.ts` and name its page in
  `src/libraryPages.ts` for the Library button at the top (LIBUI-7).
- **Money and items move in one D1 batch** with a condition on every statement, and later
  statements check a **mark** (a random token the first statement wrote) so two taps at once can
  never charge twice. Examples: `routes/field.ts` (plots), `routes/barns.ts` (buildings, animals),
  `routes/merchant.ts` (sales). Delete the last ones before subtracting.
- **No timers.** Time-based state is computed when asked: crops from day counts, weekly Community
  Center weeks settle on the first call after Monday (`routes/community.ts`), animals are fed
  when the player sleeps (`routes/sleep.ts`), the blessing month comes from `now`.
- **Dice** come from `randomInt` passed into `createApp`, so tests pick them (`picks(...)` in
  `tests/helpers/session.ts`). Battles have their own stream (the 4th argument).
- **Shops**: `game/merchants.ts` (prices they pay, starters, stock) + `routes/merchant.ts`
  mounted per townsperson + `frontend/src/merchants.ts` (their words) + `MerchantScreen`.
- **Buildings and animals**: one description per kind. Backend `BARN` / `COOP` in
  `routes/barns.ts` (tables, columns, words) drive `buildingRoutes` and `animalRoutes`; frontend
  `BARNS` / `COOPS` in `components/BarnsScreen.tsx` drive `BuildingsScreen` and `BuildingScreen`;
  `CowShop.tsx` has `COWS` / `CHICKENS`. A third kind is mostly a third entry plus a migration.
- **Places to make things**: `WORKBENCH` / `KITCHEN` / `MAGIC_TABLE` in `routes/workbench.ts` (table, recipes, words) and in
  `components/WorkbenchScreen.tsx`. Another is another entry on each side plus a table. Overnight machines are the same in
  `routes/overnight.ts` and `components/MachinesScreen.tsx`, and what a townsperson builds or sells for the farm is `components/Builds.tsx`.
- **A live game** between phones is one entry in `frontend/src/rooms/games.ts`: its rules as a `LiveGame` and its screen (ROOM-22). Copy `src/golf/game.ts`, or
  `src/poker/game.ts` when something is hidden or dealt. Screens share `components/rooms/gameUi.tsx`.
  One where everyone plays at once is a `TogetherGame` (ROOM-28): copy `src/cart/`; a race shares `rooms/race.ts` and `components/rooms/RaceResults.tsx`. One played with buttons goes on the Peachy Boy (`components/peachyBoy/`, PBOY). One people drop into, with a busy field that the host's phone decides: `src/snakes/`, on Thumbs (`components/thumbs/`, THUMB).
  `tests/helpers/pretendPhones.ts` has a pretend network and server to play a whole room in a test.
- **Fights** start in `routes/fights.ts` (energy, who goes first, the battle, one write), for Delving and the mine's bosses; the
  turns are `routes/battle.ts`. An enemy's stats come from `monsterStats` in `shared/combat.ts`.
- **Names** typed by players (characters, farms, animals) all go through
  `backend/src/shared/names.ts` (`cleanName`, `nameProblem`), on both sides.
- **Medals** are Bag items with an id pattern, `gold-medal-N` (`shared/items.ts`: `medalOf`,
  `itemName`, `itemPicture`), because tiers have no top.

Pages are app state in `App.tsx`; with many more pages, consider a small page registry or a
router instead of growing the if/else.

Art (requests and importing): [`docs/ux/art.md`](../ux/art.md).
