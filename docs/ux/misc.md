# Miscellaneous

Rule prefix: `MISC` · Numbers: `balance.misc` · Code: `frontend/src/components/MiscScreens.tsx`,
`src/random.ts`, `src/phoneStore.ts` · Tiles: [app-shell.md](app-shell.md) (SHELL-14)

The launcher's Miscellaneous section also has Settings, Share and Admin (SHELL-14); this page is about the rest.

Two table-top helpers that have nothing to do with the farm: dice, and a life counter for card games.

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

## Ideas / not now

- Rolling several dice at once, and a counter for more than one player: not chosen (the user, 2026-12-22).
