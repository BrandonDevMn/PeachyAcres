# Decisions

Newest first. Format: what we chose, why, and what we rejected.

## 2026-12-19: Spec 057 admin player details

- User: show all the new player info, read-only; last played as a date and time in the phone's
  time zone; list last played first; a player's page in 5 tabs (Summary, Bag, Skills, Farm,
  Animals); Admin gets its own icon (their art).
- Claude's calls: no action history (nothing new stored); the details reuse the player's own
  views, read without side effects (withered crops aren't cleared by an admin looking).

## 2026-12-19: Spec 055 Lola McLucky's casino

- User: a casino townsperson (Lola McLucky, their character and art) with Slots and Blackjack; a
  play costs 2 Gold and 5 energy, a win pays 150% of the bet (3); the bet is always 2; slots are 3
  reels, three of a kind wins about 50%; blackjack is classic Hit/Stand, dealer to 17, ties lose;
  no skill yet.
- Claude's calls: the server's d100 decides slots and the reels show it (a loss never shows three
  alike); reel pictures are existing items (no new art); cards are drawn by the app; reaching 21
  stands at once; one open hand per player that survives a reload.

## 2026-12-19: Spec 051 admin panel

- User: admins set on the server only (brandon04); Admin row at the bottom of the You page; see
  every player (names, pictures, stats, joined, last played) and their Bag; add/remove items;
  every change logged with a page; removals confirm.
- Claude's calls (approved): items and medals by tier, 1 to 9,999, removal stops at 0; admin calls
  under /api/v1/admin, 403 for everyone else. Last played uses the sliding session's last use.


