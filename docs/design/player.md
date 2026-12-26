# Player

Rule prefix: `PLAYER` · Numbers: `balance.player` · Code: `backend/src/shared/names.ts`,
`shared/icons.ts`, `shared/farm-icons.ts`, `game/character.ts`, `game/farm.ts`, `game/stats.ts`,
`game/skills.ts` (character level), `routes/character.ts`, `routes/farm.ts`,
`frontend/src/components/NameField.tsx`, `CharacterScreen.tsx`, `FarmScreen.tsx`,
`EditCard.tsx`, `ProfileCards.tsx` · Screens: [ux/onboarding.md](../ux/onboarding.md)

Each farm has one character (a name and an avatar) and one farm (a name and a picture). The
character has energy and health, and a level that grows with their skills.

## Setting up

- **PLAYER-1** A signed-in farm without a character sees "Create your character" (Step 1 of 2)
  every time until it saves one; then, without a farm set up, "Choose your farm" (Step 2 of 2);
  then the game. Closing the app halfway comes back to the step it left.
- **PLAYER-2** Setup starts with "Choose a name". The character screen has the avatar under it, to make its body (AVATAR-2) in the starter clothes; the farm screen has
  "Choose a picture" too (PLAYER-16), one of 4 (`shared/farm-icons.ts`: Cottage, Tech dome, Swamp hut, Desert oasis, each with its name).
  "Start farming" waits for a name, "Move in" for both. Nothing is saved to the server before that, so everything can be changed again.
  *Why:* the farm picture is looks only; it never changes the game.
- **PLAYER-3** One character and one farm per account: saving either a second time answers 409.
  Changing them later is ACCOUNT-6 (character) and PLAYER-8 (farm).

## Names (character, farm and animal names)

- **PLAYER-4** A name is typed. After cleaning (`cleanName`), it is `NAME_MIN` to `NAME_MAX`
  characters of letters (accented ones too: é, ñ, ü), numbers, spaces, `-` and `'`, with at least
  one letter or number, and not on the rude-word list (checked with spaces and punctuation
  removed). The problem shows as you type: "3 to 20 characters", "Letters, numbers, spaces, - and
  ' only", "Please pick a different name". The server checks the same rules (`nameProblem`), and
  its refusal shows until the name changes.
  *Why some short rude words are missing:* they hide inside ordinary words ("Scunthorpe").
- **PLAYER-5** Character names and farm names are each unique ignoring capitals and spacing
  (`nameKey`); your own current name counts as free. A taken name says "That name is taken" in
  the name's popup, which stays open, and stays in the box; the dice gives another. Setup finds out at
  "Start farming" or "Move in", and opens the popup again.
- **PLAYER-6** The dice suggests a free name: for a character, an adjective, a noun and a number
  from 1 to 999 ("SunnyPeach42", from the lists in `game/character.ts`); for a farm, a word and a
  place word ("Bramble Farm", `game/farm.ts`).
- **PLAYER-7** Under the name field: "Don't use your real name."
  *Why:* a typed name is game text, not personal data; the game stores nothing personal.

## Editing names and pictures

- **PLAYER-16** A name card (`EditCard.tsx`) has the name with a pencil and, for a farm, its picture with another; a character's shows their portrait (AVATAR-29). The whole picture and the whole name are tappable, not only the pencils. The picture opens a
  popup with every picture, the chosen one outlined; the name opens one with the name box, the dice and
  "Don't use your real name." Each popup has its own Save, off until something differs. Closing it any
  other way changes nothing.

- **PLAYER-8** The farm page has the farm's card (PLAYER-16) with the 4 farm pictures. Saving updates the
  title, the card and the launcher's Farm tile.

## Energy and health

- **PLAYER-9** A new character starts with energy `balance.player.startEnergy` of the same and
  health `balance.player.startHealth` of the same, stored on the server. Characters made before
  energy rose keep what they have (the column defaults are 10, so old code and rows keep working).
- **PLAYER-10** Energy and health are whole numbers from 0 to their maximum. The footer shows them
  as a number over a thin bar ("940", SHELL-4), read aloud as "Energy, 940 of 1000" and "Health, 10 of 10", on game pages
  only (SHELL-4). What spends and refills them is in each system's doc; sleep fills both (TIME).
- **PLAYER-11** This month's blessing can raise the maximums shown (TIME); the stored maximums
  don't change.
- **PLAYER-17** Farmers from before energy grew ten times are converted once, before the first thing they do after it: energy, its
  maximum and the uses left in their Watering cans, times ten, a can never past what a new one has. `characters.energy_x10` says it's
  done; new characters start with it. The Admin list shows everyone in the new numbers.
  *Why on a visit, not in the migration:* the old code runs on the migrated database until the deploy finishes (DEPLOY-6).

## Character level

- **PLAYER-12** The character level is ⌊sum of all six skill levels ÷
  `balance.player.skillLevelsPerCharacterLevel`⌋ + 1, with no top. A new character (six skills at
  level 1) is level 1.
- **PLAYER-13** Each character level above 1 adds `balance.player.energyPerLevel` max energy and
  `balance.player.healthPerLevel` max health. Only the maximums go up: nothing is refilled. Monthly
  blessings work on the new maximum.
- **PLAYER-14** The action that takes the sum across a multiple levels the character up at once,
  in one guarded write, so two actions at the same moment level up once. A player owed several
  levels gets them all on their next action.
  *Why stored, not computed:* the level and its bonus are stored (`characters.level`, inside
  `energy_max` and `health_max`) so every read doesn't have to add up skills.
- **PLAYER-15** The level shows as "Lv N" in the footer, "Level N" and "{n} more skill levels to
  level N+1" on the You card, and in the Admin list. A level-up toast says "You reached level N!
  +{energy} energy, +{health} health" (the PLAYER-13 numbers) and wins over a skill's level-up toast that comes with it.

## Ideas / not now

- Farm milestones; cosmetic customization (from the UX handoff, 2026-12-18).
