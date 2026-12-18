# 009 Settings and profile

**Status:** Draft
**Last updated:** 2026-12-18

## Goal

Under Inventory on your page, a Settings row (gears icon) opens a Settings menu with "Delete my
character". A Profile row (ID badge icon) opens a Profile menu where the player changes their user
name and character icon.

## Decided with the user (2026-12-18)

- Settings row below Inventory, icon `docs/specs/art/009-settings-gears-reference.png`.
- Settings contains "Delete my character".
- Profile row opens a Profile menu, icon `docs/specs/art/009-profile-badge-reference.png`, where
  the player can change their user name and character icon (spec 003 said this would come later).
- **Profile is a row on your page.** Your page lists Inventory, Profile, Settings.
- **"Delete my character" erases everything:** character, farm, items, sign-in. The player lands
  on the sign-in screen and is told to remove the passkey from the Passwords app.

## Rules

1. **Your page rows:** Inventory, Profile ("Your name and picture", badge icon), Settings
   ("Game options", gears icon), then "More coming soon."
2. **Profile menu.** Bar: your icon, "Peachy Acres" above "Profile", the badge icon (pop-up: "Your
   profile is your name and picture. Change them here whenever you like."). Content: the back row
   (to your page); your current name in large text with a "New name" button; the 21-icon grid
   with your current icon outlined; a "Save changes" button, disabled until something changed.
3. **New name** asks the server for an unused name (spec 003 rules). Nothing changes until "Save
   changes". Saving checks the name like spec 003 and that it is free (your own current name
   counts as free). Your old name becomes free for others. If the new name was taken first: the
   fresh suggestion and "That name was just taken. Here is a new one." After saving: "Saved." and
   the top-left icon and your page title update.
4. **Settings menu.** Bar: your icon, "Peachy Acres" above "Settings", the gears icon (pop-up:
   "Settings for your game. More options are coming soon."). Content: the back row (to your
   page), then a red "Delete my character" button.
5. **Delete.** Tapping it opens a pop-up: "Delete everything?" / "This erases your character, your
   farm and everything in your backpack. It cannot be undone." with "Delete everything" (red) and
   "Keep playing". "Keep playing", tapping outside or Escape closes it and nothing happens.
6. **"Delete everything"** asks the server to erase this farm's inventory, farm profile,
   character, sessions, passkeys and the farm itself, all in one write, and to clear the session
   cookie. Then the player sees "Your farm is gone." with: "To finish, remove the Peachy Acres
   passkey from your phone: Settings, Passwords, Peachy Acres." and a "Start over" button that
   goes to the sign-in screen.
7. The server decides everything: who you are (session), whether a name is valid and free, and
   what is deleted. Deleting needs a session; there is no way to delete another farm.

## API (all need a session)

| Method | Path | Request | Response | Errors |
| ------ | ---- | ------- | -------- | ------ |
| PATCH | `/api/character` | `{ userName, iconId }` | `{ character }` | 400 bad name or icon, 404 no character, 409 name taken (with `{ suggestion }`), 401 |
| DELETE | `/api/account` | none | `{ deleted: true }`, session cookie cleared | 401 |

No database changes.

### Icons

`frontend/public/menus/settings.png` (gears) and `frontend/public/menus/profile.png` (badge), cut
like the other menu icons.

## Edge cases

- Deleting cannot be undone, so it needs a clear confirm step.
- We cannot delete the passkey from the player's phone; only the player can, in the Passwords app.
- A new name follows spec 003's rules (generated, unique, reroll); the old name becomes free.

## Acceptance criteria

- [ ] AC-1: Your page lists Inventory, Profile and Settings rows, in that order.
- [ ] AC-2: Profile shows your name, the icon grid with your icon outlined, and a disabled "Save
      changes"; "New name" and picking an icon enable it.
- [ ] AC-3: Saving changes the name and/or icon on the server; the old name is free afterwards; the
      top bar shows the new icon and name.
- [ ] AC-4: The server rejects a bad name or icon, and a name taken by someone else (409 with a
      suggestion, shown with the taken message); keeping your own name is allowed.
- [ ] AC-5: Settings shows the back row and "Delete my character"; the pop-ups have their texts.
- [ ] AC-6: "Keep playing", outside tap and Escape cancel the delete; nothing is erased.
- [ ] AC-7: "Delete everything" erases the farm's inventory, profile, character, sessions, passkeys
      and farm, and no other farm's data; the cookie is cleared; old sessions get 401.
- [ ] AC-8: After deleting, "Your farm is gone." with the passkey instructions; "Start over"
      shows the sign-in screen.
- [ ] AC-9: Every tap target is at least 44 x 44 points.

## Open questions

1. ~~Profile row~~ Answered 2026-12-18: on your page.
2. ~~What delete erases~~ Answered 2026-12-18: everything; back to the sign-in screen.
3. **To confirm at approval:** the wording below.
