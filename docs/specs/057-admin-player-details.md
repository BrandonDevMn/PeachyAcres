# 057 Admin: everything about a player

**Status:** Built (2026-12-19; on-device check pending)
**Last updated:** 2026-12-19

## Goal

Spec 051's admin panel, updated with everything the game has added since (skills, level, animals,
dogs, the casino), so an admin can see what a player is up to. Read-only, except the Bag as
before. "Last played" and "Joined" show the date and time. Designed with the user one question
at a time (2026-12-19).

## Rules

1. **Read-only:** the admin can see everything below but change only the Bag (spec 051 rule 1,
   logged as before).
2. **Date and time:** "Last played" and "Joined" show the date and the time in the admin's phone's
   time zone, e.g. "Dec 19, 2026, 3:42 PM", on the list and on the player's page. "Never" when a
   farm has never played. (Last played is already exact: spec 051's notes.)
3. **The list:** **last played first**; farms that never played at the bottom, newest first. Each
   row adds the character level.
4. **A player's page has 5 tabs:**
   - **Summary:** character and farm name and picture, level and the way to the next (spec 054),
     day, energy, health, joined, last played; **right now**: a battle in progress (enemy, its
     health and yours), an open Blackjack hand (both totals), and unread letters.
   - **Bag:** as spec 051 (add, remove with a confirm).
   - **Skills:** each skill's level, XP into the level and chance (spec 053).
   - **Farm:** every plot (spec 044) with its 10 slots: empty, or the crop with ripe, watered today
     or thirsty.
   - **Animals:** each barn's cows and trough, each coop's chickens and trough (fed, milked or
     gathered today), each dog bed's Cavalier (name, coat, been on today's adventure).
5. **The Admin icon:** Admin (in the ☰ menu, on the You page and the Admin page's ⓘ) uses its own
   picture, `menu-admin` (the user's art: a key, a clipboard and a star), not the Settings gear.
6. **Nothing new is stored.** No action history is kept or shown (the user's no-personal-data
   rule); everything comes from what the game already has.

## API

Additive only (spec 011):

- `GET /api/v1/admin/players` adds each player's `level`; the order becomes last played first
  (never-played last, newest joined first).
- `GET /api/v1/admin/players/:id` adds a `details` field (null without a character):
  `{ level, levelProgress, skills, plots, barns, coops, dogs, battle, blackjack, unreadLetters }`,
  each in the same shape the player's own game uses (`SkillView`, the field slots, `BarnView`,
  `CoopView`, `DogsResponse["beds"]`, `Battle`, `BlackjackHand`), so nothing new is invented.

## UI

- Tabs across the top of the player's page; Summary opens first. Each tab is one screen; the long
  ones (Farm with many plots, Animals with many barns) scroll.
- Times use the phone's own time zone and format (US style: "Dec 19, 2026, 3:42 PM").

## Edge cases

- A farm with no character: Summary only (as today), no other tabs.
- A player mid-battle or mid-hand: shown as it stands; the admin can't touch it.
- The dealer's hidden card stays hidden in the admin view too (same `BlackjackHand`).

## Acceptance criteria

- [x] AC-1: The list is last played first, never-played at the bottom, with level and a
      date-and-time last played.
- [x] AC-2: A player's page has Summary, Bag, Skills, Farm and Animals tabs with the info above;
      only the Bag can change.
- [x] AC-3: Joined and last played show the date and time in the phone's time zone.
- [x] AC-4: Other admins' rules stay: non-admins get 403, every Bag change is logged.

## Notes from building

- The user asked for its own Admin icon after the draft, sent the art, and so approved the spec.
- Server: `routes/admin.ts` reads the details with the game's own views (`buildingsView`,
  `dogsView`, `battleView`, `handView`, `skillXps`, `fieldView`). The field is read without
  clearing withered crops (the player's own read does that), so the admin view changes nothing.
- App: `AdminScreens.tsx` (`dateTime`, `PlayerTabs`).
- Tests: `backend/tests/routes/admin-player-details.test.ts`,
  `frontend/tests/admin-player-details.test.tsx`; the spec 051 tests moved to the new time format.

## Open questions

None.
