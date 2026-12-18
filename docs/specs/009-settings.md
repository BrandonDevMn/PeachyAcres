# 009 Settings

**Status:** Draft
**Last updated:** 2026-12-18

## Goal

Under Inventory on your page, a Settings row (gears icon) opens a Settings menu. It holds an Info
page with the frontend and backend version numbers, and "Delete my character", which erases
everything so the player can start over.

Split from the first draft of spec 009 at the user's request; the profile is spec 010.

## Decided with the user (2026-12-18)

- Settings row below Inventory on your page, icon `docs/specs/art/009-settings-gears-reference.png`.
- Settings contains "Delete my character".
- Settings also has an **Info page** that shows the frontend and backend version numbers (added
  by the user 2026-12-18).
- **"Delete my character" erases everything:** character, farm, items, sign-in. The player lands
  on the sign-in screen and is told to remove the passkey from the Passwords app.

## Rules

1. **Your page rows:** Inventory, then Settings ("Game options", gears icon), then "More coming
   soon." (Spec 010 puts Profile between Inventory and Settings.)
2. **Settings menu.** Bar: your icon, "Peachy Acres" above "Settings", the gears icon (pop-up:
   "Settings for your game. More options are coming soon."). Content: the back row (to your
   page), then an "Info" row ("Version numbers", gears icon), then a red "Delete my character"
   button.
3. **Delete.** Tapping it opens a pop-up: "Delete everything?" / "This erases your character, your
   farm and everything in your backpack. It cannot be undone." with "Delete everything" (red) and
   "Keep playing". "Keep playing", tapping outside or Escape closes it and nothing happens.
4. **"Delete everything"** asks the server to erase this farm's inventory, farm profile,
   character, sessions, passkeys and the farm itself, all in one write, and to clear the session
   cookie. Then the player sees "Your farm is gone." with: "To finish, remove the Peachy Acres
   passkey from your phone: Settings, Passwords, Peachy Acres." and a "Start over" button that
   goes to the sign-in screen.
5. The server decides what is deleted, from the session. There is no way to delete another farm.
6. **Info page.** Bar: your icon, "Peachy Acres" above "Info", the gears icon (pop-up: "The version
   numbers of the game. Handy when something looks wrong."). Content: the back row (to Settings,
   "Back to settings"), then two lines: "Game (frontend)  v0.15" and "Server (backend)  v0.15".
   The frontend number is the one built into the page; the backend number comes from the server.
   If the server can't be reached, the backend line says "unknown".
7. **Backend version.** The backend gets its own version number in `backend/src/version.ts`,
   changed by hand in the same way as the frontend's (spec 001 rule 10), and bumped together with
   it on each release. When the two differ, the phone is running an old cached page.

## API (needs a session)

| Method | Path | Request | Response | Errors |
| ------ | ---- | ------- | -------- | ------ |
| DELETE | `/api/account` | none | `{ deleted: true }`, session cookie cleared | 401 |
| GET | `/api/version` | none (no session needed) | `{ version: "0.15" }` | |

No database changes.

### Icon

`frontend/public/menus/settings.png` (gears), cut like the other menu icons.

## Edge cases

- Deleting cannot be undone, so it needs the confirm pop-up.
- We cannot delete the passkey from the player's phone; only the player can, in the Passwords app.
  If they keep it and tap "Sign in", the server no longer knows it: "That passkey didn't work."
- A network failure while deleting shows the offline screen; nothing is half-deleted (one write).

## Acceptance criteria

- [ ] AC-1: Your page lists Inventory, then Settings.
- [ ] AC-2: Settings shows the back row and "Delete my character"; the pop-up has its text.
- [ ] AC-3: "Keep playing", outside tap and Escape cancel the delete; nothing is erased.
- [ ] AC-4: "Delete everything" erases the farm's inventory, farm profile, character, sessions,
      passkeys and farm, and no other farm's data; the cookie is cleared; old sessions get 401.
- [ ] AC-5: After deleting, "Your farm is gone." with the passkey instructions; "Start over"
      shows the sign-in screen.
- [ ] AC-6: Every tap target is at least 44 x 44 points.
- [ ] AC-7: Settings has an Info row that opens the Info page; its back row returns to Settings.
- [ ] AC-8: The Info page shows the frontend version and the backend version from `/api/version`,
      and "unknown" for the backend when the server can't be reached.

## Open questions

1. ~~What delete erases~~ Answered 2026-12-18: everything; back to the sign-in screen.
2. **To confirm at approval:** the wording above, and the gears icon for the Info row and page
   until there is Info art.
