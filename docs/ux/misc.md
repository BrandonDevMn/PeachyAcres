# Miscellaneous

Rule prefix: `MISC` · Numbers: `balance.misc` · Code: `frontend/src/components/MiscScreens.tsx`,
`UpdaterScreen.tsx`, `src/random.ts`,
`src/phoneStore.ts`, `src/pwa/updater.ts` · Tiles: [app-shell.md](app-shell.md) (SHELL-14)

The launcher's Miscellaneous section also has Settings, Share and Admin (SHELL-14); this page is about the rest.

Two table-top helpers that have nothing to do with the farm: dice, and a life counter for card games. And the Updater, for
getting the newest version of the game.

- **MISC-1** Dice and Life Counter are tiles in the launcher's Miscellaneous section, each its own
  page. Neither calls the server or saves anything there.
  *Why:* the user's rule. It's also why their dice are the phone's, not `randomInt`.
- **MISC-2** Dice shows a button for each of `balance.misc.dice`. A tap rolls that one die at once and
  shows its number big, with which die it was. Every face is equally likely. Each roll steps in
  anew, so the same number twice still looks rolled.
- **MISC-3** The Life Counter shows one total, starting at `balance.misc.lifeStart`, with − and +, one at
  a time. It has no lowest or highest number: some cards allow less than 0.
- **MISC-4** The total stays on the phone, whoever is playing, until Reset, which asks first and puts
  it back to `lifeStart`. If the phone refuses storage, it lasts until the app closes.

## The Updater

- **MISC-5** Updater is a tile in the launcher's Miscellaneous section, after Settings, with its own page, picture and
  banner. The game never says by itself that there's an update (FE-14).
- **MISC-6** "Last update" shows the running game's build stamp (FE-19) as its date, time (in the phone's timezone) and
  build code, "Development build" for a local one, and under them the server's: "Dec 18, 2026, 3:42 PM · 6ead015", or
  "unknown" when it can't be reached.
- **MISC-7** "Check for update" asks the server which build it has. The same one: "You have the latest version."
  Another one is put in place at once, with no further question, and the game starts again on Todos.
- **MISC-8** The button says "Checking…" and "Updating…" and can't be tapped meanwhile; with an update found, a line says
  "Found one! The game will start again in a moment." If the server can't be reached: "Couldn't check. Try again in a
  moment."

## Ideas / not now

- Rolling several dice at once, and a counter for more than one player: not chosen (the user, 2026-12-22).
