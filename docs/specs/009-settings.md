# 009 Settings

**Status:** Built (2026-12-18; on-device check pending)
**Last updated:** 2026-12-18

## Goal

Under Inventory on your page, a Settings row (gears icon) opens a Settings menu. It holds an Info
page with the frontend and backend build stamps, and "Delete my character", which erases
everything so the player can start over.

Split from the first draft of spec 009 at the user's request; the profile is spec 010.

## Decided with the user (2026-12-18)

- Settings row below Inventory on your page, icon `docs/art/reference/009-settings-gears-reference.png`.
- Settings contains "Delete my character".
- Settings also has an **Info page** that shows the frontend and backend version (added by the
  user 2026-12-18).
- Settings also links to the **source code**: https://github.com/BrandonDevMn/PeachyAcres (added by
  the user 2026-12-18).
- **Build stamps replace version numbers** (user's choice, option 2): an automatic stamp of build
  time and commit, shown only on the Info page. The hand-bumped "v0.14" goes away everywhere.
- **"Delete my character" erases everything:** character, farm, items, sign-in. The player lands
  on the sign-in screen and is told to remove the passkey from the Passwords app.

## Rules

1. **Your page rows:** Inventory, then Settings ("Game options", gears icon), then "More coming
   soon." (Spec 010 puts Profile between Inventory and Settings.)
2. **Settings menu.** Bar: your icon, "Peachy Acres" above "Settings", the gears icon (pop-up:
   "Settings for your game. More options are coming soon."). Content: the back row (to your
   page), then an "Info" row ("Build details", gears icon), then a "Source code" row ("See how the
   game is made", gears icon, "›"), then a red "Delete my character" button.
3. **Delete.** Tapping it opens a pop-up: "Delete everything?" / "This erases your character, your
   farm and everything in your backpack. It cannot be undone." with "Delete everything" (red) and
   "Keep playing". "Keep playing", tapping outside or Escape closes it and nothing happens.
4. **"Delete everything"** asks the server to erase this farm's inventory, farm profile,
   character, sessions, passkeys and the farm itself, all in one write, and to clear the session
   cookie. Then the player sees "Your farm is gone." with: "To finish, remove the Peachy Acres
   passkey from your phone: Settings, Passwords, Peachy Acres." and a "Start over" button that
   goes to the sign-in screen.
5. The server decides what is deleted, from the session. There is no way to delete another farm.
6. **Info page.** Bar: your icon, "Peachy Acres" above "Info", the gears icon (pop-up: "When this
   copy of the game was built. Handy when something looks wrong."). Content: the back row (to
   Settings, "Back to settings"), then two lines, "Game (frontend)" and "Server (backend)", each
   with a build stamp: the build time in the phone's own timezone and the short commit code, for
   example "Dec 18, 2026, 3:42 PM · 6ead015". The frontend stamp is baked into the page; the
   backend stamp comes from the server. If the server can't be reached: "unknown". A copy built on
   a computer instead of by Cloudflare shows "Development build".
7. **Build stamps are automatic.** Cloudflare's build writes the time and commit
   (`WORKERS_CI_COMMIT_SHA`) into one shared file before building, so the page and the server get
   the same stamp from the same build. When they differ, the phone is running an old cached page.
8. **Source code row** is a link to https://github.com/BrandonDevMn/PeachyAcres. It opens outside
   the game (a new browser tab or Safari sheet), so the game stays where it was.
9. **No more version numbers.** "v0.14" leaves the plain top bar (sign-in, setup, offline) and
   `frontend/src/version.ts` is removed. Spec 001 rule 10 and AC-13 are retired.

## API (needs a session)

| Method | Path | Request | Response | Errors |
| ------ | ---- | ------- | -------- | ------ |
| DELETE | `/api/account` | none | `{ deleted: true }`, session cookie cleared | 401 |
| GET | `/api/version` | none (no session needed) | `{ time, commit }` (time is ISO or null for a development build) | |

No database changes.

### Icon

`frontend/public/menus/settings.png` (gears), cut like the other menu icons.

## Edge cases

- Deleting cannot be undone, so it needs the confirm pop-up.
- We cannot delete the passkey from the player's phone; only the player can, in the Passwords app.
  If they keep it and tap "Sign in", the server no longer knows it: "That passkey didn't work."
- A network failure while deleting shows the offline screen; nothing is half-deleted (one write).

## Acceptance criteria

- [x] AC-1: Your page lists Inventory, then Settings.
- [x] AC-2: Settings shows the back row and "Delete my character"; the pop-up has its text.
- [x] AC-3: "Keep playing", outside tap and Escape cancel the delete; nothing is erased.
- [x] AC-4: "Delete everything" erases the farm's inventory, farm profile, character, sessions,
      passkeys and farm, and no other farm's data; the cookie is cleared; old sessions get 401.
- [x] AC-5: After deleting, "Your farm is gone." with the passkey instructions; "Start over"
      shows the sign-in screen.
- [x] AC-6: Every tap target is at least 44 x 44 points.
- [x] AC-7: Settings has an Info row that opens the Info page; its back row returns to Settings.
- [x] AC-8: The Info page shows the frontend stamp and the backend stamp from `/api/version` in the
      phone's timezone; "unknown" when the server can't be reached; "Development build" for a
      local build.
- [x] AC-9: No screen shows a "v0.xx" version any more.
- [x] AC-10: Settings has a "Source code" link to https://github.com/BrandonDevMn/PeachyAcres that
      opens outside the game, and is at least 44 x 44 points.

Tests: `backend/tests/routes/settings.test.ts`, `frontend/tests/settings.test.tsx`,
`frontend/tests/build-stamp-script.test.ts`. Stamp: `backend/src/shared/build-info.ts` (committed
dev default) and `scripts/write-build-info.mjs` (run by the root `npm run build`, writes only when
`WORKERS_CI=1`). Never commit a generated stamp.

## Open questions

1. ~~What delete erases~~ Answered 2026-12-18: everything; back to the sign-in screen.
2. **To confirm at approval:** the wording above, and the gears icon for the Info row and page
   until there is Info art.
