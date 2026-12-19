# Codebase map

Where things live and the patterns they follow (2026-12-19). For the rules, see
[`CLAUDE.md`](../../CLAUDE.md); for the state of the project, [`handoff.md`](handoff.md).

## Layout

```
backend/                 Hono API on Cloudflare Workers, D1 via Drizzle
  migrations/            0001…0016 SQL, applied in order (manually on live; see handoff.md)
  src/index.ts           createApp(now, randomInt, limiters, battleInt): every route is mounted here
  src/auth/              passkeys (SimpleWebAuthn), sessions (sliding 1-year cookie), rules
  src/db/schema.ts       Drizzle tables (mirror the migrations)
  src/game/              PURE rules, no I/O, 100% coverage: prices, dice, growth, costs
  src/routes/            one file per area; they call src/game and write with D1 batches
  src/shared/            types and lists used by BOTH sides (frontend imports via @shared)
  src/http/              apiError, rate limits, same-site (Origin) check
  tests/game, tests/routes   Vitest in the Workers runtime with a real local D1
frontend/                React + Vite + Tailwind v4 PWA
  src/App.tsx            the app: status, pages, tabs, and every page's content switch
  src/menus.ts           Page type, PAGES (name, ⓘ text, icon, parent = where Back goes), BACK_TO
  src/components/AppShell.tsx   top bar, footer and the ☰ menu (spec 052); App passes nav items
  src/api.ts             every call to the server (apiFetch adds X-Peachy-Build)
  src/icons.ts           every icon id; ALL_ICONS must match public/icons exactly (a test checks)
  src/components/        screens and pieces (MenuItemRow, Sheet, ConfirmDialog, NameField, …)
  src/merchants.ts, community.ts, carpenter.ts   townspeople's words (the user's, verbatim)
  src/itemInfo.ts        Bag categories, "where it comes from", who buys it
  art/pixel/<id>.png     48×48 source art → scripts/make-pixel-icons.py → public/icons/
  tests/                 Vitest + Testing Library; fake servers per test file
docs/specs/              NNN-name.md, the source of truth; README.md is the index and status
docs/ai-notes/           this folder: memory for the next session
docs/ux-handoff/         the user's design handoffs (reference)
```

## Patterns to copy

- **A new feature** = a spec in `docs/specs/` (Draft → user approves → Built with ACs ticked and
  "Notes from building"), pure rules in `backend/src/game/`, a route file, shared types in
  `backend/src/shared/types.ts` (additive only), a migration if needed, API calls in
  `frontend/src/api.ts`, a page in `menus.ts` (with a parent) + `App.tsx` (and a ☰ row in
  `navItems()` if it's a top-level place), and tests named after
  the spec on both sides (`NNN-name` → `name.test.ts(x)`).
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
- **Names** typed by players (characters, farms, animals) all go through
  `backend/src/shared/names.ts` (`cleanName`, `nameProblem`), on both sides.
- **Medals** are Bag items with an id pattern, `gold-medal-N` (`shared/items.ts`: `medalOf`,
  `itemName`, `itemPicture`), because tiers have no top.

## Art pipeline (the user supplies every picture)

1. Write the art request as one copy-paste block: ids, 48 × 48, at most 32 colours, dark brown
   outline, magenta (#FF00FF) background for objects, full square for places and scenes.
2. The user sends a zip. Unzip it into its own folder under `/home/claude/incoming/`, look at
   every picture (make a contact sheet and Read it).
3. Copy into `frontend/art/pixel/<id>.png`. For magenta backgrounds, remove the magenta by
   flood-filling from the edges (keeps purple inside the picture, like ribbons or a bottle cap);
   remove magenta that the picture fully encloses by hand (a pail's handle).
4. `python3 frontend/scripts/make-pixel-icons.py` writes `public/icons/`. Add the ids to
   `src/icons.ts` and bump the count in `tests/pixel-icons.test.ts`.
5. Bigger scenes and sheets: `scripts/import-panel-art.py` (panels split by gutters).
