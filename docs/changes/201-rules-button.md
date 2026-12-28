# 201 A Rules button on every game

**Status:** Approved (Draft → Approved → deleted when built; git keeps it)
**Touches:** `docs/ux/library.md`, `docs/design/rooms.md`. No server change, no migration.

## Goal

How to play is one tap away in every game, without leaving it.

## Rules

- **LIBUI-11** (new) Every game has a button, "Rules", that opens a pop-up with how to play: Slots, Blackjack, Hay There, Solitaire, Tug of War, Dig Site, Chop Chop, Golf, chess, carrom
  and poker. The pop-up scrolls inside itself (DS-21) and shows the words of the game's library page, so the two never disagree. Names in it aren't links.
- **LIBUI-7** (changed, one sentence added) On a game's page the Rules button is in the Library button's place.
- **ROOM-27** (new) In a room, Rules is on the game's screen and where everyone picks. The game doesn't wait: the turn's clock runs on and shows in the pop-up when it's your turn.
- **MINI-15** (new) In a mini game, opening Rules stops the game until it's closed. In Hay There it's only there between runs.

## Numbers

None.

## Tech notes

Dice and the Life Counter are tools, not games, and keep their Library button.

## Acceptance

A test goes through every game in the casino and in `GAMES` and fails for one without rules, so a new game can't miss them. On the phone: the button fits on an iPhone 16e in poker
with 8 seated.

## Open questions

None, once the user approves Rules replacing the Library button on game pages.
