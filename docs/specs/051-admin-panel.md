# 051 Admin panel

**Status:** Draft
**Last updated:** 2026-12-19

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

## Rules (proposed, to confirm)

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

## Open questions

1. Approve the proposed rules above.
