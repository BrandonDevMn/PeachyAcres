# 090 Solitaire: dragging, the drawn cards, the top row

**Status:** Approved (the user, 2026-12-22, from a recording of another solitaire app)
**Touches:** `docs/design/casino.md` (CASINO-10, CASINO-11, CASINO-14, CASINO-15). No API, no migration.

Drag a card or a run; a wrong drop slides back; tapping stays. The last three drawn cards stay
fanned out, only the top one playable. Top row: the four piles on the left (blank, each ace taking
the next free one), the drawn cards, the deck in the right corner. The user's card back.
Not wanted: gliding cards, a full-screen table, a timer, moves, a score, hints.
