# Fishing

Rule prefix: `FISH` · Numbers: `balance.fishing`, `balance.shops.buys.gill` (what each fish sells for) · Code: `backend/src/game/fishing.ts`,
`routes/fishing.ts`, `shared/fish.ts` (the fish and their rarities) · Screen: [ux/fishing.md](../ux/fishing.md)

Mining and foraging climb. Fishing is a gamble, like opening a pack of cards: every cast is the same, and any of them can bring
a Mythic. What a cast needs and costs is [gathering.md](gathering.md)'s (GATHER-1 to GATHER-4, GATHER-6, GATHER-8).

- **FISH-1** Fishing has no stages. Nothing makes it harder, and every cast is the same as any other. `GET /me/stages` still says how far
  a farm once climbed, and a stage sent with a cast is ignored.
  *Why:* installed pages from when fishing had stages read and send them (BE-7).
- **FISH-2** A cast rolls up to three times, on the server: whether something bites (GATHER-4), then which rarity,
  then which fish of that rarity, each as likely as the others.
- **FISH-3** Six rarities: Common, Uncommon, Rare, Epic, Legendary, Mythic. Their odds are `balance.fishing.rarityOdds`,
  out of the catches, not the casts. The answer to a cast says the `rarity`.
- **FISH-4** The odds are the same for everyone, always. Level, pole and blessing change only whether something
  bites, and nothing guarantees a rarity after bad luck.
  *Why:* rare fish will always be rare (the user's choice, 2026-12-24).
- **FISH-5** A catch is always exactly one fish.
- **FISH-6** Every rarity has at least two fish that can be caught:

  | Rarity | Fish (`FISH_BY_RARITY`) |
  | ------ | ---- |
  | Common | Trout, Puddle Perch |
  | Uncommon | Clover Carp, Buttermilk Catfish |
  | Rare | Honeycomb Bream, Bluebell Betta |
  | Epic | Thunder Pike, Lanternfin |
  | Legendary | Golden Peach Koi, Moonlit Sturgeon |
  | Mythic | Starfall Dragonfish, Aurora Ray |

  Gill pays the same for both fish of a rarity.
- **FISH-7** The four seasonal fish can't be caught for now (GATHER-12), and have no rarity.
- **FISH-8** Every catch is counted for the player, by fish (`fish_catches`), in the same write as the catch. Nothing shows the counts yet.
  *Why:* a collection page comes later, and nobody should lose the catches made before it (the user's choice, 2026-12-24).

## Ideas / not now

- The collection page: a slot for each fish by rarity, dark shapes until caught, and "New!" at the flip.
- Always a fish, or a guaranteed rarity after enough catches (both offered and declined 2026-12-24).
