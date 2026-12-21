# 060 The launcher

**Status:** Draft (Draft → Approved → deleted when built; git keeps it)
**Touches:** `docs/ux/app-shell.md`, `docs/ux/farm.md`, `docs/ux/bag-and-you.md`,
`docs/ux/town-screens.md`, `docs/ux/onboarding.md`, `docs/design/community.md`,
`docs/design/player.md`, `docs/design/admin.md`, `docs/design/account.md`,
`docs/design/animals.md`,
`docs/tech/codebase-map.md`, `frontend/src/menus.ts`, `AppShell.tsx`, `App.tsx`. No balance, no
migration, no API change.

## Goal

Cut navigation time: the time a player spends on pages they don't enjoy (the Crossroads,
Peachyville, the farm and You hubs) just to get somewhere. One button in the middle of the footer
opens a launcher grid of every place in the game, so anywhere is two taps away from anywhere,
and something to do is always one tap away. The ☰ menu, the Crossroads, the hub pages, ⓘ and
per-page help go away.

*Why this isn't the rejected tab bar (2026-12-19):* it's one button, not a row of tabs, and it
replaces Home and Bag instead of adding to them.

## Rules

### docs/ux/app-shell.md

- **SHELL-1** (changed) Every page is in `PAGES` (`menus.ts`) with its name, icon and parent (deep
  pages only). A page is app state, not an address: reopening the app starts at the empty launcher (SHELL-15).
- **SHELL-2** (changed) The top bar: one row, at least 44 points tall, under the iPhone's safe area
  (FE-10): "‹ Back" on the left (read as "Back to {parent}") on deep pages only; the page's name
  centred, in the rounded font, on one line cut off with "…". Nothing on the right.
- **SHELL-3** (removed: no ⓘ)
- **SHELL-4** (changed) The footer: one row, at least 44 points tall, above the home indicator, on
  every game page. The launcher button is in the middle; on its left "Lv N", energy ("86/100")
  and health ("10/10"); on its right Gold (once known) and the short date ("Spring 11", read aloud
  as the full date). In a battle only the stats show, with no launcher button. Stats are numbers,
  not bars.
  *Why "Spring 11":* a three-letter month read oddly ("Fal").
  *Why the middle:* it's where the thumb rests, one-handed.
- **SHELL-5** (removed: no ☰ menu)
- **SHELL-6** (changed) Pages the launcher opens have no Back: the launcher is how you leave them.
  Deep pages have Back, which goes to their fixed parent: a plot to Plots, a barn to Barns, a coop
  to Coops, Slots and Blackjack to Lola, an admin's player and Recent changes to Admin, Info to
  Settings.
  *Why a fixed parent, not history:* Back is always predictable.
- **SHELL-7** (removed: no Crossroads)
- **SHELL-8** (changed) If the server says the database is down, the empty launcher shows "The farm
  is closed. Try again soon." under the title, and no arrow.
- **SHELL-9** (changed) Deeper pages slide in, Back slides out (DS-7); jumps from the launcher
  crossfade. The page's name changes at once. Each page keeps its scroll position.
- **SHELL-10** (changed) No pop-in: the game reads the plots, the Bag, the barns, the coops and the
  letters when it starts, so every page opens complete and refreshes in place (DS-15).
  *Why:* pages that read their own data on opening grew rows and filled in after a moment. When a
  new page needs data, read it at game start.
- **SHELL-11** (changed, device) Nothing scrolls on the empty launcher, the farm page, Profile and
  action screens on a 375 × 667 point screen or bigger. Long lists (the launcher, the Bag, a shop,
  Admin) may scroll.
- **SHELL-14** (new) **The launcher.** The footer's middle button, with the Crossroads picture
  (`menu-crossroads`), opens the launcher: a full-screen
  overlay above the footer, read as "Places". The button reads "Open places" / "Close places" and
  tapping it again closes the launcher, as does Escape. The page behind keeps its state. Tapping a
  tile goes there and closes the launcher. Tiles are 3 per row: the picture over the name. Four
  sections with headings, in this order:
  - **Activities:** Go fishing, Go mining, Go foraging (each opens this season's place);
  - **Your farm:** Farm, Plots, Barns, Coops, Dogs, Sleep, Mail;
  - **Town:** the townspeople in the town's order (TOWN-1), then the News Board;
  - **You:** Profile, Settings, Bag, Welcome (the peach app icon), then Admin for admins only
    (ADMIN-2).
  Every tile reuses an existing picture: the season's place for the activities, the farm's own
  picture for Farm, the soil for Plots, a person's portrait for each townsperson.
  It stays drawn while closed (hidden and out of reach) so its pictures are ready. Tiles show no
  badges or counts.
- **SHELL-15** (new) **The empty launcher** (`empty-launcher` in `PAGES`) is where the game opens.
  Its title and its tile read "Welcome"; it says "Welcome" and has an arrow pointing down at the
  launcher button. It has no Back.
  *Why not "welcome" in code:* the signed-out screen is already "the welcome" (ONBOARD-1).
- **SHELL-12** (unchanged) Sign-in, setup and offline keep the plain bar, no footer.

Ideas / not now, add:
- Badges on launcher tiles and a dot on the launcher button for crops ready and new letters:
  not now (the user, 2026-12-21).
- Per-page help (ⓘ), and the explanations only it gave: dropped (the user, 2026-12-21).
- New art for the launcher button and the Welcome tile: later (the user, 2026-12-21).
- The ☰ menu and the Crossroads: replaced by the launcher (2026-12-21).

### docs/ux/farm.md

- **FARMUI-1** (changed) The farm page (the launcher's Farm tile) is the farm's profile: the banner
  with the farm's picture and pencil (PLAYER-8) and the season's line (as today, on the farm's
  tint), then its stats: "Day {n} on the farm" (the day count + 1), plots owned, barns and coops
  with how many cows and chickens, and dogs. No rows: Plots, Barns, Coops, Dogs, Sleep and Mail
  are launcher tiles.

### docs/ux/bag-and-you.md

- **BAG-1** (removed: ⓘ text)
- **BAG-6** (changed) **Profile** starts with a character card: your portrait (96 points), your
  name, "Level N" and the skill levels to the next (PLAYER-15).
- **BAG-7** (changed) Under the card: your skills (SKILL), then the name and picture editor
  (ACCOUNT-6), then the Share button (ACCOUNT-15).
- The doc's "You page" heading becomes "Profile"; the farm's name and day count move to the farm
  page (FARMUI-1).

### docs/ux/town-screens.md

- **TOWNUI-1** (removed: no Peachyville page; the townspeople are launcher tiles, SHELL-14)

### docs/ux/onboarding.md

- Intro text (changed): "… then two setup steps, then the empty launcher (SHELL-15)."

### docs/design/community.md

- **COMM-8** (changed) Last sentence becomes: "New letters show in the Mailbox." (no counts
  elsewhere for now).

### docs/design/player.md

- **PLAYER-8** (changed) Last sentence: "Saving updates the title and the banner."

### docs/design/admin.md

- **ADMIN-2** (changed) Only admins see Admin: the last tile in the launcher's You section, with
  its own picture (`menu-admin`, a key, a clipboard and a star).

### docs/design/account.md

- **ACCOUNT-6** (changed) "The Profile page (the launcher's Profile tile) …"
- **ACCOUNT-15** (changed) "Profile ends with a full-width …" (rest unchanged).

### docs/design/animals.md

- **ANIMAL-13** (changed) drop "; the ⓘ texts say \"at your Ranching chance\"".

## Numbers

None.

## Tech notes

- Game-start loading moves out of the Crossroads screen to `App.tsx` (or a small data hook), so
  every page still opens complete. The tests' fake servers must answer the same URLs at start
  (FE gotcha: "Fake servers in tests throw on unknown URLs").
- `PAGES` loses `crossroads`, `peachyville`, `player`; gains `empty-launcher`. Pages with no parent are the
  launcher's. ⓘ texts and `aboutLabel` go; the ⓘ text strings in `menus.ts` are deleted (ask
  before deleting anything else).
- `MenuItemRow` stays (Plots, Barns, Coops, shops still use rows).
- Admin still needs `GET /api/v1/me` to know whether to show its tile.

## Acceptance

- Every rule above has a test, citing its ID.
- Device checks (screenshots to ask for): the footer on the iPhone with the longest values
  ("Lv 12", "120/120", "12/12", "99,999", "Summer 28") fits on one row; the launcher open, top and
  bottom; the empty launcher's arrow lines up with the button; SHELL-11 on the empty launcher, the farm
  page (with all its stats) and Profile (card, skills, editor and Share on one screen).

## Open questions

None. Answered 2026-12-21: Profile takes the You card, skills and Share; the farm page shows all
four stats; the button reuses the Crossroads picture; Welcome uses the peach icon for now; the ⓘ
explanations go; the page is `empty-launcher`; the sleep sheet is enough guard for a Sleep tile.
Waiting on the user's approval.
