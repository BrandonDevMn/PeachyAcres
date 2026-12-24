# Offline mode

Rule prefix: `OFF` · Code: `frontend/src/offline.ts` (the places and who played last), `components/OfflineScreen.tsx`,
`src/pwa/offlineFiles.ts`, `Game` in `App.tsx`, `apiFetch` in `src/api.ts` · Switch: `src/switches.ts`

What needs no server works with no connection, and a switch lets the player choose that on purpose.

- **OFF-1** With no connection the page says "Can't reach the farm", with Try again, and under it "These work without the internet":
  tiles for Solitaire, Dice, Life Counter and Shelf Help (`OFFLINE_PLACES`). Each opens as its own page, with Back to this one and no bar
  at the bottom, since there's no farm to show.
  Solitaire is just for fun there: only a win with a connection pays (SOLI-18).
- **OFF-2** Everything about the farm stays online (FE-13).
  *Why:* the server keeps the farm. If the phone kept its own copy, two could disagree about what the player owns.
- **OFF-3** Settings has a switch, "Offline mode": "Only what works without the internet. Your farm waits." It's off until switched on,
  works at once, and is kept on the phone through closing the game.
- **OFF-4** While it's on, the game asks the server nothing (`apiFetch` refuses every call), and opens on the same page, saying "Offline
  mode is on" with a "Go online" button in place of Try again. That button turns the switch off and opens the farm.
  *Why there:* Settings can't be reached offline.
  *Note:* with a signal, the phone still loads the page itself from the network first (FE-12), so new versions keep coming.
- **OFF-5** Nobody is pulled out of a place that works: losing the signal, or getting it back, changes nothing there. The next page
  that needs the server finds out.
- **OFF-6** Whose Solitaire game it is, and who Paige greets, is the farmer who played last on this phone. After Log out, deleting that
  farmer, or being signed out, and on a phone nobody has played on, there are no tiles.
- **OFF-7** (device) With Airplane Mode on, closing the game and opening it again reaches the page, and all four places work, pictures
  included.
- **OFF-8** Each time the game opens online it keeps this version's page, its files and every picture those places show
  (`OFFLINE_PICTURES`), if they aren't kept yet, in the caches the service worker answers from.
  *Why:* a new worker empties the last version's pictures (FE-20), so after an update the first opening with no signal had none.

## Ideas / not now

- The normal game with everything else greyed out: not chosen (the user, 2026-12-24).
