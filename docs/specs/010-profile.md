# 010 Profile

**Status:** Built (2026-12-18; on-device check pending)
**Last updated:** 2026-12-18

## Goal

A Profile row on your page (ID badge icon) opens a Profile menu where the player changes their
user name and character icon (spec 003 said this would come later).

Split from the first draft of spec 009 at the user's request.

## Decided with the user (2026-12-18)

- Profile is a row on your page, icon `docs/art/reference/009-profile-badge-reference.png`.
- In it the player can change their user name and character icon.

## Rules

1. **Your page rows:** Inventory, Profile ("Your name and picture", badge icon), Settings (spec
   009), then "More coming soon."
2. **Profile menu.** Bar: your icon, "Peachy Acres" above "Profile", the badge icon (pop-up: "Your
   profile is your name and picture. Change them here whenever you like."). Content: the back row
   (to your page); your current name in large text with a "New name" button; the 21-icon grid
   with your current icon outlined; a "Save changes" button, disabled until something changed.
3. **New name** asks the server for an unused name (spec 003 rules). Nothing changes until "Save
   changes". Saving checks the name like spec 003 and that it is free (your own current name
   counts as free). Your old name becomes free for others. If the new name was taken first: the
   fresh suggestion and "That name was just taken. Here is a new one." After saving: "Saved." and
   the top-left icon and your page title update.
4. The server decides whether a name is valid and free; the browser only shows.

## API (needs a session)

| Method | Path | Request | Response | Errors |
| ------ | ---- | ------- | -------- | ------ |
| PATCH | `/api/v1/me/character` (spec 011) | `{ userName, iconId }` | `{ character }` | 400 bad name or icon, 404 no character, 409 name taken (with `{ suggestion }`), 401 |

No database changes.

### Icon

`frontend/public/menus/profile.png` (badge), cut like the other menu icons.

## Edge cases

- Two players saving the same new name at the same moment: the unique name index rejects one.
- Changing only the icon keeps the name; changing only the name keeps the icon.

## Acceptance criteria

- [x] AC-1: Your page lists Inventory, Profile, Settings, in that order.
- [x] AC-2: Profile shows your name, the icon grid with your icon outlined, and a disabled "Save
      changes"; "New name" and picking another icon enable it.
- [x] AC-3: Saving changes the name and/or icon on the server; the old name is free afterwards; the
      top bar shows the new icon and name.
- [x] AC-4: The server rejects a bad name or icon, and a name taken by someone else (409 with a
      suggestion, shown with the taken message); keeping your own name is allowed.
- [x] AC-5: The pop-up has its text; every tap target is at least 44 x 44 points.

Tests: `backend/tests/routes/profile.test.ts`, `frontend/tests/profile.test.tsx`. Screen:
`frontend/src/components/ProfileScreen.tsx`; route: PATCH in `backend/src/routes/character.ts`.

## Open questions

1. ~~Profile row~~ Answered 2026-12-18: on your page.
2. **To confirm at approval:** the wording above.
