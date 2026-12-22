# 091 Hay There at The Lucky Peach

**Status:** Approved (the user, 2026-12-22)
**Touches:** `docs/design/hay-there.md` (new, HAY), `balance.hayThere`, migration 0028, `/games/` art.

Tap to flap a chicken through gaps between towers of hay bales. 1 energy a run, 1 Gold for every 10
bales, no cap (the user's numbers). Every 10 bales it gets a little faster and the gaps a little
tighter, up to a limit (speeds and gaps are Claude's picks, to tune after the user plays). No
scores kept. One call to start; a second only when Gold was won. The server believes the phone but
refuses more bales than the time allows. Leaving ends the run and keeps what it earned.
