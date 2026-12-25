# Admin

Rule prefix: `ADMIN` · Code: `backend/src/routes/admin.ts`, `frontend/src/components/AdminScreens.tsx`
· Players are kept apart: [tech/backend.md](../tech/backend.md)

An admin can see every player and add or remove items in their Bag. It's a tool for the user, not
part of the game.

## Who

- **ADMIN-1** Admins are set on the server only (the `admins` table); the user's farm is the first.
  No screen makes or removes admins. Every call under `/api/v1/admin` checks that the session's farm
  is an admin and answers 403 `forbidden` otherwise. `GET /api/v1/me` says whether you're an admin.
- **ADMIN-2** Only admins see Admin: the last tile in the launcher's Miscellaneous section (SHELL-14),
  with its own picture (`menu-admin`, a key, a clipboard and a star).

## Players

- **ADMIN-3** The player list shows each character and farm name and picture, level, day, energy,
  health, plots, barns and coops, joined and last played, with a search box. It's ordered last
  played first; farms that never played go last, newest first. Dates show the date and time in the
  admin's phone's time zone ("Dec 19, 2026, 3:42 PM"), or "Never". Last played is the newest
  session's last use, or when the farm's session moved to another farmer or logged out; nothing else about a player is stored or shown (no sign-in details, passkeys
  or addresses).
- **ADMIN-4** A player's page has five tabs, read-only except the Bag:
  - Summary: names and pictures, level and the way to the next, day, energy, health, joined, last
    played; right now: a battle (enemy, its health and theirs), an open Blackjack hand (both
    totals), unread letters;
  - Bag: the player's inventory ([ux/inventory.md](../ux/inventory.md)): an item's card has how many, Add and Remove, and "Add an item"
    opens every item in the game. Any item, or a medal by colour and tier, 1 to `MAX_ADMIN_CHANGE` at a time;
    removing more than they have removes what's there, never below 0. A tool added is new; the most worn go first. Removals ask first ("Remove 5
    Trout from SunnyPeach42?"); adds don't. A fish added goes in their Fishe-dex (FISH-10);
  - Skills: each skill's level, XP into the level and chance;
  - Farm: every plot's slots (empty, or the crop: gave a fruit today, watered today or thirsty);
  - Animals: each barn's cows and trough, each coop's chickens and trough, each kennel's Cavaliers and trough.

## The log

- **ADMIN-5** Every add and remove is logged (which admin, which player, item, amount, when) and
  shown on a "Recent changes" page. The panel can't edit or delete the log. Nothing else (no
  player action history) is kept.

## Ideas / not now

- None yet.
