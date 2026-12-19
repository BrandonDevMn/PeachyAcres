# 043 Community Center and Mailbox

**Status:** Built (2026-12-19; on-device check pending)
**Last updated:** 2026-12-19

## Goal

A server-wide weekly goal in town: every player gives items toward one shared target. The top
three givers get medals, delivered as letters to a new Mailbox on their farm.

## Decided with the user (2026-12-19)

- **One goal per week**, in a 3-week loop: Oak Wood, then Stone, then Trout. Loop 1 asks for 20
  each; every new loop asks 50% more, **rounded up**: 20, 30, 45, 68, 102, 153 ...
- **Medal tier = the loop**: weeks 1-3 are tier 1, weeks 4-6 tier 2 (30 wood, 30 stone, 30
  trout), and so on.
- **Weeks run Monday 00:00 to Sunday 23:59:59 UTC.** The first week starts as soon as it goes
  live and ends that Sunday.
- **Goal missed by the week's end:** no medals that week, and the loop resets to the start
  (20 Oak Wood, tier 1).
- **Going over the goal is allowed** (changed 2026-12-19): the box stays open all week, even after
  the goal is reached, and everything offered is taken and counts for ranks. Example: goal 20,
  one player gives 11 on Monday, another gives 12 on Sunday: the town has 23 of 20.
- **Ranks:** by amount given that week; a tie goes to whoever reached that amount first.
- **Medals:** 1st Gold, 2nd Silver, 3rd Bronze Community Medal, with the week's tier. Bag items
  that can't be sold.
- **Leaderboard:** the top 3 plus your own place (character name, picture, amount).
- **Giving gets nothing else** (no Gold, no thank-you letter).
- **Only the exact item counts:** Oak Wood, Stone, Trout (not seasonal fish, jewels or finds).
- **Medals stack** by colour and tier ("Gold Community Medal · Tier 1 ×2"); a new tier is its own
  Bag entry.
- **Giving works during a battle** (like selling).
- **Mailbox on the farm:** letters you open; a medal is attached and you tap Take to move it to
  your Bag. **The letter disappears once taken.** A badge on the Farm tab and the Mailbox row shows
  new mail.
- **Bonnie's page, top to bottom:** her line, this week's goal with a progress bar, Give (− / +
  like the shops), the top 3 plus your place, "Ends Sunday" countdown.
- **Bonnie's missed-goal line** replaces her greeting all week after a missed goal.

## The host: Bonnie McTogether (the user's character)

- Menu line: "Weekly town goals and medals" (shortened from "Contribute to weekly town goals and
  earn community medals" to fit the row; to confirm).
- Bio: "Bonnie is an enthusiastic community organizer who believes anything can be accomplished
  with teamwork, a clipboard and a plate of cookies. She keeps a scrapbook of every town
  achievement and insists on throwing a celebration whenever someone donates the first log of the
  week. Her emergency confetti cupboard is considerably larger than her actual office."
- Catchphrase: "It takes a village, and I've got the clipboard!"
- Greetings: "There you are! Ready to put the 'unity' in community?" / "Many hands make light
  work. Especially if they're carrying snacks!" / "Welcome, neighbor! Every little contribution
  makes a big difference."
- After giving: "Every bit counts! I'll put another happy little tick on my clipboard."
- Goal reached: "We did it! Somebody open the emergency confetti cupboard!"
- Missed goal: "We didn't quite make it, but that's alright. A peach doesn't ripen overnight!"
- Letters, signed "Bonnie McTogether":
  - Gold: "You came 1st this week! Your incredible generosity earned you a Gold Community Medal,
    and I've used an entirely unreasonable amount of confetti in your honor."
  - Silver: "You came 2nd this week! Please accept this Silver Community Medal and a tremendous
    thank-you from everyone in Peachyville."
  - Bronze: "You came 3rd this week! You've earned a Bronze Community Medal and a permanent spot
    in my very crowded scrapbook of wonderful neighbors."
- Art (delivered 2026-12-19): person-bonnie-mctogether, menu-community-center, menu-mailbox,
  item-letter, item-gold-medal, item-silver-medal, item-bronze-medal.

## Rules (approved 2026-12-19)

1. **Where:** Bonnie is a row in Peachyville after Marnie (before the News Board). The Mailbox is
   a row on the Farm page under Sleep.
2. **Giving:** you pick an amount up to what you hold; at least 1. A character is needed.
3. **Goal reached:** once the week's total reaches the goal, the bar says "Goal reached!" and
   Bonnie says her goal-reached line instead of a greeting; giving stays open.
4. **Fewer than 3 givers:** only the places that exist get medals (one giver: Gold only).
5. **Settling a week needs no timer:** the first call after Monday 00:00 UTC settles the past
   week once (medal letters, next goal or reset), safely even if two calls arrive together. A
   week that nobody played through still counts as missed.
6. **Leaderboard privacy:** only character names, pictures and amounts are shown (spec 024).
7. **Medal names:** "Gold Community Medal · Tier 2" in the Bag; the tier is text, not art.
8. **New mail badge:** a dot with the number of letters on the Farm tab and the Mailbox row.
9. **The countdown:** "Ends Sunday" while more than a day is left, then "Ends in 5h" style.

## API

| Method | Path | Request | Response | Errors |
| ------ | ---- | ------- | -------- | ------ |
| GET | `/api/v1/me/community` | | 200 `CommunityResponse` (week, top 3, you) | 404 no character |
| POST | `/api/v1/me/community/gifts` | `{ quantity }` | 200 `CommunityResponse` + `items` | 400, 404, 409 `not_enough` |
| GET | `/api/v1/me/mail` | | 200 `{ letters }` | |
| POST | `/api/v1/me/mail/takes` | `{ letterId }` | 200 `{ letters, items }` | 400, 404 |

Medals are Bag items `gold-medal-N`, `silver-medal-N`, `bronze-medal-N` (N = tier), sorted after
every other item. No shop buys them.

## Data

Migration 0010 (applied live 2026-12-19 before the code): `community_weeks` (one row per week,
made by the first call of the week), `community_gifts`, and `mail` with a unique index on
(farm, week) so a week's medal can't be sent twice. Deleting an account deletes its gifts and mail.

## Acceptance criteria

- [x] AC-1: The first week asks for 20 Oak Wood at tier 1; three met weeks give wood, stone, trout,
  then 30 Oak Wood at tier 2 (20, 30, 45, 68 ...).
- [x] AC-2: Gifts take everything offered, even past the goal, only this week's item, only what you
  have; giving works during a battle.
- [x] AC-3: Ranks by amount; a tie goes to whoever reached it first; the board shows the top 3 and
  your place with character names and pictures only.
- [x] AC-4: A met week sends Gold, Silver, Bronze letters at its tier to the top 3 (fewer givers,
  fewer letters), once, on the first call after it ends.
- [x] AC-5: A missed week, or one nobody played, sends none and restarts at 20 Oak Wood; Bonnie
  says her missed line all that week.
- [x] AC-6: The Mailbox row on the farm and a badge on the Farm tab count letters; opening one
  shows Bonnie's letter; Take moves the medal to the Bag (stacking) and the letter goes.
- [x] AC-7: Medals show in the Bag under Medals as "Gold Community Medal · Tier 1", can't be sold.
- [x] AC-8: Bonnie's page: her line, the goal and bar, Give with − / +, the board, the countdown.

Tests: `backend/tests/game/community.test.ts`, `backend/tests/routes/community-center.test.ts`,
`frontend/tests/community-center.test.tsx`.

## Notes from building

- Found and fixed a live bug on the way: selling exactly half a stack lost the other half
  (`docs/ai-notes/bugs.md`, 2026-12-19). The gift uses the fixed order.
- The Mailbox count is read on the Crossroads and the farm; a failed read leaves the badge as it was.

