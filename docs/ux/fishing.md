# The Fishing page

Rule prefix: `FISHUI` · Code: `frontend/src/components/CatchCard.tsx`, `ActivityScreen.tsx`, `ChanceCard.tsx`, `src/rarity.ts`, `catch-*` in
`index.css` · Game rules: [design/fishing.md](../design/fishing.md)

The same screen as mining and foraging ([action-screens.md](action-screens.md)), made to feel like opening a pack of cards.

- **FISHUI-1** There's no stage bar: the skill bar comes first. The chance card has no stage line either.
- **FISHUI-2** A catch comes up in the message box (ACT-4), taller here and always the same height, as a card lying face down, with the playing
  cards' peach back ([CARDS-3](cards.md)), edged and glowing in its rarity's color, the glow wider the rarer it is. Beside it: the rarity's name and "Something's on the line!" Nothing
  names or shows the fish yet, to VoiceOver either.
- **FISHUI-3** After a moment (`FLIP_MS`) the card turns itself over, whatever its rarity, with Auto on or off: the fish, its rarity, and
  the message ("Got one! You caught a Trout!"). Nothing has to be tapped. The action button says "Casting…" until then, and the
  next cast can't start before that. The fish is already in the Bag, so leaving first loses nothing (ACT-8).
  *Why the button waits:* every fish is seen before the next cast (the user's choice, 2026-12-24).
- **FISHUI-4** Auto (ACT-15) never stops for a rarity. It leaves an Epic, Legendary or Mythic fish up for `AUTO_BIG_CATCH_MS` before the
  next cast, longer than the others. When a catch used the last of the energy, DS-20's pop-up waits as long, so it doesn't cover the fish.
- **FISHUI-5** Rarity colors (`RARITY_COLOR`): Common grey, Uncommon green, Rare blue, Epic purple, Legendary gold, Mythic red. The rarity's name is
  always there too, never the color alone.
- **FISHUI-6** In place of what a hit can bring (ACT-14), the chance card lists the six rarities, each with its exact odds in percent, and
  marks the last catch's once it's turned over.
- **FISHUI-9** Under the rarities, the chance card says which sets are in the pond (FISH-9): "Core and Winter fish are biting."
- **FISHUI-7** With Reduce Motion on, the glow is still and the card turns over at once (DS-12).
- **FISHUI-8** (device) The card pops up, glows and turns over smoothly.

## Ideas / not now

- Tapping the card to turn it over: taken out (the user, 2026-12-24).
