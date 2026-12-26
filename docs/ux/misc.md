# Miscellaneous

Rule prefix: `MISC` · Numbers: `balance.misc` · Code: `frontend/src/components/MiscScreens.tsx`,
`LifeTable.tsx`, `UpdaterScreen.tsx`, `src/random.ts`, `public/dice/` (made by `scripts/make-dice.py`), `src/awake.ts`,
`src/phoneStore.ts`, `src/pwa/updater.ts` · Tiles: [app-shell.md](app-shell.md) (SHELL-14)

The launcher's Miscellaneous section also has Settings, Share and Admin (SHELL-14); this page is about the rest.

Two table-top helpers that have nothing to do with the farm: dice, and a life counter for card games. And the Updater, for
getting the newest version of the game, and keeping the screen awake.

- **MISC-1** Dice and Life Counter are tiles in the launcher's Miscellaneous section, each its own
  page. Neither calls the server or saves anything there.
  *Why:* the user's rule. It's also why their dice are the phone's, not `randomInt`.
- **MISC-2** Dice shows a button for each of `balance.misc.dice`, with that die's picture over its name; the last one rolled is
  outlined. A tap rolls that one die: its picture tumbles on the parchment, then its number shows on the ribbon under it, with
  "You rolled a d6!" above. Every face is equally likely, and the same number can come twice in a row; each roll tumbles anew, so
  it still looks rolled.
  *Why repeats stay:* without them, rolling a d6 twice could never give doubles (the user's choice, 2026-12-24).
- **MISC-19** The number is decided at the tap; the tumble (`ROLL_MS`) only shows it. A tap on a die waits for the one that's tumbling
  to land. With Reduce Motion on the number shows at once. VoiceOver reads the result once, when it lands.
- **MISC-20** Under the parchment are the last `balance.misc.rollsShown` rolls, newest first ("d6: 3"), always on one line, so the dice never move. They go when the player
  leaves the page.
- **MISC-21** The dice pictures have no numbers or dots on them, and the d2 is a coin.
  *Why:* a die drawn showing a 5 over a rolled 3 looks wrong.
- **MISC-31** A d2's result says "Heads (1)" or "Tails (2)" on the ribbon. In the last rolls it stays a number ("d2: 1").
  *Why a number there:* five rolls have to fit on one line (MISC-20).
- **MISC-22** (device) The tumble is smooth, and the sound comes with the tap.
- **MISC-3** The Life Counter opens on one player's total, starting at `balance.misc.lifeStart`, with − and +, one at a time, and
  under them a button for each of `balance.misc.lifeSteps`. It has no lowest or highest number: some cards allow less than 0.
- **MISC-4** The total stays on the phone, whoever is playing, until Reset, which asks first and puts
  it back to `lifeStart`. If the phone refuses storage, it lasts until the app closes. One player's total and each
  table's (MISC-23) are kept apart.

### Two or four players

Code: `frontend/src/components/LifeTable.tsx`

- **MISC-23** Under the steps are "2 players" and "4 players". Each opens a table that fills the whole screen, with one colored panel per
  player. The page itself always opens on one player.
- **MISC-24** A new table first asks what everyone starts at: one of `balance.misc.tableLifeChoices`, with
  `balance.misc.tableLifeStart` already chosen. A game under way (someone's total has changed) opens as it was left, with no question.
- **MISC-25** Each panel faces its player. With two, the top one is upside down. With four, two sit along each long side of the phone.
- **MISC-32** Every total at a table has a line under it, on the side nearest its player.
  *Why:* seen from another side, a 6 and a 9 look the same (the user, 2026-12-25). Every number has one, so nothing comes and goes.
- **MISC-26** Tapping the half of a panel with − or + changes that total by 1, as the finger lands. There are no bigger steps at a table.
  *Why as it lands:* iOS sends no click for two fingers at once, so one of two players tapping together would be missed.
- **MISC-27** In the middle of the table are Exit and Reset. Exit (or Escape) goes back to the one-player page and keeps the totals. Reset asks
  what everyone starts at, with this game's start already chosen, then puts every panel there; Cancel changes nothing.
- **MISC-28** (device) Two players tapping at once both count, a quick double tap doesn't zoom, and nothing sits under the clock.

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

## The screen stays awake

Code: `frontend/src/awake.ts`

- **MISC-9** While the game is on the screen, the phone doesn't dim or lock by itself, on every page. It asks when the game opens, when
  it comes back to the screen, and at the next tap if the phone said no or let go. Leaving the game or locking the phone by hand
  works as always. A phone that refuses (Low Power Mode, or iOS before 18.4) sleeps as usual, and nothing is said.
  *Why every page, with no time limit:* the user's choice (2026-12-24).
- **MISC-10** Settings has a switch, "Keep the screen awake": "While the game is open. Uses more battery." It's on until switched off, works
  at once, and is kept on the phone for every farmer on it. On a phone that doesn't know how it's off, with "This phone can't do this."
- **MISC-11** (device) An iPhone left alone with the game open stays lit past its Auto-Lock time, also after going to the Home Screen
  and back, and locks as usual with the switch off.

## Reduce motion

Code: `frontend/src/motion.ts`, `src/switches.ts`, `html.calm` in `index.css`

- **MISC-29** Settings has a switch, "Reduce motion": "Less movement: short fades instead of slides." It's off until switched on, works at
  once, is kept on the phone for every farmer on it, and is the only thing that counts: the phone's own setting is ignored.
  *Why:* the user's choice (2026-12-24).
  *Note:* it also shortens goes and the night (DS-12), so anyone can use it to go faster: the user's choice (2026-12-24).

(MISC-30 is retired: the switch followed the phone's own setting.)

## Sounds and music

Code: `frontend/src/sound.ts`, `src/switches.ts` · Files: `public/sounds/`, made by `scripts/make-sounds.py`

- **MISC-12** Settings has two switches, off until switched on and kept on the phone for every farmer on it: "Sounds" ("When you
  fish, mine, forage, swing a sword or roll dice.") and "Music" ("A farm tune in the background."). Each works at once.
- **MISC-13** With Sounds on, a go plays its sound as its animation starts, whether or not it finds something: fishing, mining, foraging
  and a Sword's attack (Delving and the mine's bosses), by tap or Auto. So does a die, as its tumble starts (MISC-19). A go that can't start makes none, and nor does Todos. In a mini game (MINI) each cast, swing and chop plays it.
- **MISC-14** With Music on, one tune ("Peach Porch", the user's pick) loops with no gap on every page. It stops when the game leaves the
  screen and goes on when it's back. The phone needs one tap after the game opens before it lets anything play. Music is quieter than
  the sounds.
- **MISC-15** (device) On silent the game makes no sound, and it never stops what else is playing (`audioSession.type = "ambient"`).
- **MISC-16** Nothing is downloaded until its switch is on; then it's kept like the icons (FE-20). A sound that can't load, or would come too
  late after its tap, is skipped, and nothing is said.
  *Why every sound is computed by the script:* nothing is recorded or borrowed, so they share the game's license.

## Beta features

Code: `frontend/src/beta.ts`, `src/switches.ts`

- **MISC-17** Settings has a "Beta features" switch: "Show things that aren't finished yet." It's off until switched on, for everyone, works at
  once, and is kept on the phone for every farmer on it. It only hides: the server knows nothing of it, and nothing is lost.
- **MISC-18** While it's off, what's in beta has no tile, no search result, no Recent place, no row in Todos and nothing in the library
  (LIB-12). The pages are `BETA`; for now, Delving. The mini games are in beta too: with the switch off, Fishing, Mining and Foraging have their button and Auto (MINI-1), and the library no Mini games page. A battle under way still shows its way back, whatever the switch says, and one that was in
  Delving then goes on to Todos. With Delving hidden, Todos' free Sword says "You need one to fight". Items from it keep saying where they're from, and Marnie still buys them.
  *Why the Sword, armor and Marnie stay:* the mine's bosses need them (BOSS-4).

## Ideas / not now

- Rolling several dice at once: not chosen (the user, 2026-12-22).
- Bigger steps at a table: not chosen (the user, 2026-12-24).
