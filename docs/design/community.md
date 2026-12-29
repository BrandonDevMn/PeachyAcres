# Community Center and Mailbox

Rule prefix: `COMM` · Numbers: `balance.community` · Code: `backend/src/game/community.ts`,
`routes/community.ts`, `frontend/src/community.ts` (Bonnie's words and letters, verbatim),
`components/CommunityScreen.tsx`, `components/MailboxScreen.tsx`

A server-wide weekly goal in Peachyville, hosted by Bonnie Fyde (the user's character):
every player gives items toward one shared target, and the top three givers get medals by mail.

## The weekly goal

- **COMM-1** Weeks run Monday 00:00 to Sunday 23:59:59 UTC. One goal per week, in a 2-week loop:
  Wood Planks, then Stone. Loop 1 asks for `balance.community.firstGoal` of each; every new
  loop asks `loopGrowth` times more, rounded up (20, 30, 45, 68, 102 …). The medal tier is the loop.
- **COMM-2** A missed goal (the week ends short) gives no medals and resets the loop to the start.
  A week nobody played through counts as missed. A stored Trout or Oak Wood week plays out as it is, and the next loop follows it.
- **COMM-3** Giving: 1 to what you hold (at most `maxGift`) of exactly this week's item (not
  seasonal fish, jewels or finds); a character is needed; too few is 409 `not_enough`. Giving stays
  open all week, even past the goal, and everything given counts. It gives nothing back. It works
  during a battle.
- **COMM-4** Ranks go by the amount given that week; a tie goes to whoever reached that amount
  first. 1st gets a Gold, 2nd a Silver, 3rd a Bronze Community Medal of the week's tier; with fewer
  than three givers, only the places that exist.
- **COMM-5** No timer: the first call after Monday 00:00 UTC settles the past week once (letters,
  then the next goal or the reset), safely even if two calls arrive together.
- **COMM-6** The leaderboard shows the top 3 and your own place: character name, portrait (AVATAR-29) and amount
  only (BE-11).

## Medals and mail

- **COMM-7** Medals are Bag items `gold-medal-N`, `silver-medal-N`, `bronze-medal-N` (N the tier),
  named "Gold Community Medal · Tier 2", stacking by colour and tier, sorted after every other item
  (ITEM-1). Nobody buys them.
- **COMM-8** A medal arrives as a letter from Bonnie in the Mailbox (the launcher's Mail tile).
  Opening a letter shows its text and the medal; Take moves the medal to the Bag and the letter
  disappears. Gifts from guildmates come here too (GUILD-10). New letters show only in the Mailbox for now: no counts elsewhere.

## Bonnie's page

- **COMM-9** Under Bonnie's card (TOWNUI-2), the Goal tab, top to bottom: this week's goal with a progress bar
  ("Goal reached!" once reached), Give with − / + (TOWNUI-4), the top 3 and your place, and the
  countdown: "Ends Sunday" while more than a day is left, then "Ends in 5h".
- **COMM-10** She greets you at random; after a gift, her thanks; once the goal is reached, her
  goal-reached line instead of a greeting; all week after a missed goal, her missed-goal line.
  Talk (TOWNUI-8) replaces it until the next gift.

## Ideas / not now

- More goal items, or goals chosen by season.
