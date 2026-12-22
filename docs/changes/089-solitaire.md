# 089 Solitaire at The Lucky Peach

**Status:** Approved (the user, 2026-12-22)
**Touches:** `docs/design/casino.md` (CASINO-9 to CASINO-13), `balance.casino`, migration 0027.

Klondike: one card at a time, unlimited passes and undo. 0 Gold and 5 energy to start, 10 Gold for
a win (the user's numbers). Two requests a game, a start and a win: the moves stay on the phone.
The server believes the phone about a win but pays each game once. The user's choice: not worried
about cheaters, worried about the rate limit. An unfinished game stays on the phone; New game over
one asks first and costs energy again. Plain messages until the user writes Lola's lines.
