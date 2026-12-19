# 051 Admin panel

**Status:** Built (2026-12-19; on-device check pending)
**Last updated:** 2026-12-19

> **Changed by 057** (2026-12-19): the list is last played first with the level; times show the date and time in the phone's time zone; a player's page has Summary, Bag, Skills, Farm and Animals tabs (read-only but for the Bag); Admin has its own icon.

## Goal

An admin can see every player and add or remove items in their Bag.

## Decided with the user (2026-12-19)

- **Admins are set on the server only.** The user's farm (character "brandon04", checked live
  2026-12-19) is the first admin. No screen makes or removes admins.
- **Admins see "Admin" at the bottom of the You page**; nobody else sees it, and the server refuses
  every admin call from anyone else.
- **The player list** shows each player's character and farm name and picture, game stats (day,
  energy, health, plots, barns, coops), when they joined and last played, with a search box.
- **Opening a player shows their Bag**, where the admin adds or removes items.
- **Every add and remove is logged** (which admin, which player, item, amount, when), with a
  "Recent changes" page; the panel can't edit or delete the log.
- **Removals ask first** ("Remove 5 Trout from SunnyPeach42?"); adds don't.

## Rules (approved 2026-12-19)

1. **Items:** any item in the game, and medals by colour and tier. Amounts 1 to 9,999. Removing
   more than they have removes what's there (never below 0).
2. **Last played** is the newest session's sign-in time; the game stores nothing else about a
   player (spec 024 and the user's no-personal-data rule). No sign-in details, passkeys or
   addresses are shown.
3. **API:** under `/api/v1/admin`, every call checks that the session's farm is an admin (403
   `forbidden` otherwise). The You page asks `GET /api/v1/me` whether you're an admin (a new
   optional field).
4. **Data:** an `admins` table (farm id) and an `admin_log` table; the first admin is added by a
   migration that looks up the character name.

## API

| Method | Path | Request | Response | Errors |
| ------ | ---- | ------- | -------- | ------ |
| GET | `/api/v1/me` | | adds `admin: true` for admins only | |
| GET | `/api/v1/admin/players?q=` | | `{ players }` (newest first, up to 500) | 401, 403 |
| GET | `/api/v1/admin/players/:id` | | `{ player, items }` | 401, 403, 404 |
| POST | `/api/v1/admin/players/:id/items` | `{ itemId, change }` | `{ player, items }` | 400, 401, 403, 404 |
| GET | `/api/v1/admin/log` | | `{ entries }` (newest 100) | 401, 403 |

Migration 0015 (applied live 2026-12-19 before the code): `admins` (brandon04 added) and
`admin_log`. Deleting an admin's account removes the admin row; the log keeps the names it copied.

## Acceptance criteria

- [x] AC-1: Only admins get `admin: true` and see Admin at the bottom of the You page; every admin
  call from anyone else is 403 (401 signed out).
- [x] AC-2: The player list shows character and farm names, picture, day and last played, with a
  search; a farm without a character shows with no stats.
- [x] AC-3: A player's page shows their stats, joined and last played, and their Bag; Add (any item
  or a medal by colour and tier, 1 to 9,999) needs no confirm; Remove asks first and stops at 0.
- [x] AC-4: Every real change is logged; "Recent changes" lists them newest first.

Tests: `backend/tests/routes/admin-panel.test.ts`, `frontend/tests/admin-panel.test.tsx`.

## Notes from building

- **"Last played"** is the newest session's last use, not its sign-in: sessions slide forward a
  year on every call (spec 002), so that's the newest expiry minus a year. Nothing new is stored.
- The admin calls name a player by their farm id in the address. That's the point of the panel
  and why it isn't under /api/v1/me; the admin is still only ever the session's own farm.
- Coops will join the stats when spec 050 is built.
