# Dogs: Cavaliers

Rule prefix: `DOG` · Numbers: `balance.animals` · Code: `backend/src/game/dogs.ts`,
`routes/dogs.ts`, `frontend/src/dogs.ts` (the user's names and lines, verbatim),
`components/DogScreens.tsx`

Cavalier King Charles Spaniels as farm dogs: Walter builds kennels, Daisy sells Cavaliers, and
once a day each dog can go on an adventure and, if it was fed, may bring something back.

## Rules

- **DOG-1** Walter builds kennels, `perBuilding` Cavaliers in each. Kennel 1 costs
  `balance.animals.firstKennelCost` Wood Planks, Stone and Peachies; each next one doubles all three; no
  limit. A confirm first; one write, a repeated tap builds one (like ANIMAL-2). The Kennels tile is
  always there.
- **DOG-2** Daisy sells a Cavalier for `cavalierPrice` Peachies into the first open spot (the
  lowest kennel with room); the player picks the coat, Blenheim or Black and tan. With no open spot,
  Daisy says no.
- **DOG-7** Buying a Cavalier asks first: "Buy a {coat} Cavalier for {price} Peachies?" with "Buy" and
  "Not now".
- **DOG-3** A new dog gets a random name from the user's 30; rename any time (PLAYER-4's rules);
  names can repeat.
- **DOG-4** Each dog can go on one adventure per game day, for the Milk pail's energy (SKILL-16), with the
  result at once: a d100 at the Ranching chance (SKILL-4) finds something, then a d3 picks 1 Oak
  Wood, 1 Stone or 1 Trout (December adds to the chance, TIME-8). Each dog sent earns Ranching XP. Too little energy or a dog that already
  went is refused and nothing is taken.
  *Why it costs energy:* free finds would undercut gathering (agreed 2026-12-19).
  The user's tired line names the energy: "You need {energy} energy to set off on a dog adventure."
- **DOG-5** "Send all" sends as many dogs that haven't gone today as energy and the Milk pail cover,
  kennel 1 first (SKILL-14).
- **DOG-8** An adventure needs a Milk pail, any tier: without one, 409 `no_milk_pail`, "You need a
  milk pail. Daisy has one for you in Peachyville." and nothing is taken. The pail in use wears by 1 for each dog
  (SKILL-11), and a better one adds to the chance (SKILL-10).
- **DOG-9** Each kennel has one trough. Filling it takes `troughFeed` Feed and `fillEnergy` energy,
  however many dogs live there, the same as a barn's (ANIMAL-6); a full one is refused ("The trough is
  already full."), and so is a kennel with no dogs ("No dogs live there yet."). A repeated tap fills it
  once and charges once.
- **DOG-10** Sleeping marks every dog in a kennel with a full trough as fed for the new day and empties
  those troughs (like ANIMAL-7). Only a fed dog can find something. An unfed one can still go: it costs the
  energy, earns the XP and never finds anything, the same as an unfed cow (the user's choice). A dog
  bought today can find something tomorrow if its kennel's trough is full tonight.
- **DOG-11** A Trout a dog brings back goes in the Fishe-dex (FISH-10).
- **DOG-6** The Kennels page has a card for each kennel: its dogs and open spots, each dog's name, whether
  it's fed and whether it has been out today, and the kennel's one trough; Send all and Fill all at the
  top; tap a dog to send or rename it. The result shows one of the user's found or empty lines.

## Ideas / not now

- None yet.
