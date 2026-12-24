# The Fishing page

Rule prefix: `FISHUI` · Code: `frontend/src/components/CatchCard.tsx`, `ActivityScreen.tsx`, `ChanceCard.tsx`, `src/rarity.ts`, `catch-*` in
`index.css` · Game rules: [design/fishing.md](../design/fishing.md)

The same screen as mining and foraging ([action-screens.md](action-screens.md)), made to feel like opening a pack of cards.

- **FISHUI-1** There's no stage bar: the skill bar comes first. The chance card has no stage line either.
- **FISHUI-2** A catch comes up in the message box (ACT-4), taller here and always the same height, as a card lying face down, with the playing
  cards' peach back ([CARDS-3](cards.md)), edged and glowing in its rarity's color, the glow wider the rarer it is. Beside it: the rarity's name and "Something's on the line! Tap to see it." Nothing
  names or shows the fish yet, to VoiceOver either.
- **FISHUI-3** A tap on the card, or on the action button, which says "See your catch" meanwhile, turns it over: the fish, its rarity, and the
  message ("Got one! You caught a Trout!"). The next cast can't start before that. The fish is already in the Bag, so leaving first
  loses nothing (ACT-8).
  *Why the button too:* the thumb never has to move between casts.
- **FISHUI-4** With Auto on (ACT-15), Common, Uncommon and Rare cards turn over by themselves after a moment (`AUTO_FLIP_MS`). An Epic,
  Legendary or Mythic one waits for the tap; then Auto goes on.
- **FISHUI-5** Rarity colors (`RARITY_COLOR`): Common grey, Uncommon green, Rare blue, Epic purple, Legendary gold, Mythic red. The rarity's name is
  always there too, never the color alone.
- **FISHUI-6** In place of what a hit can bring (ACT-14), the chance card lists the six rarities, each with its exact odds in percent, and
  marks the last catch's once it's turned over.
- **FISHUI-7** With Reduce Motion on, the glow is still and the card turns over at once (DS-12).
- **FISHUI-8** (device) The card pops up, glows and turns over smoothly.

## Ideas / not now

- None yet.
