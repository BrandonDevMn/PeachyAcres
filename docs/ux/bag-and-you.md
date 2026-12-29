# Bag and You

Rule prefix: `BAG` · Code: `frontend/src/components/BagScreen.tsx`, `src/itemInfo.ts`,
`src/App.tsx` (Profile) · Game rules: [design/items.md](../design/items.md),
[design/player.md](../design/player.md), [design/account.md](../design/account.md)

The Bag (a launcher tile) shows what you carry; Profile (another) is your character card, your
skills, your name, and your [avatar](avatar.md) and its clothes.

## The Bag

- **BAG-1** The page is titled "Bag". It opens filled with what the game last knew (SHELL-10); if nothing is
  known yet, soft placeholder tiles show, never text.
- **BAG-2** The Bag is the whole inventory ([inventory.md](inventory.md)), Peachies first, under All. Their card says they can be sent to a guildmate or go in a
  guild's chest; they can't be sold or thrown away. With nothing at all:
  "Your backpack is empty."
- **BAG-4** What can be done is at the bottom of the item's card (INV-6): Eat or Drink for food (BAG-8), Use for a tool (SKILL-13) or "In
  use", Sell for what a shop buys (BAG-10, BAG-12) and Throw away (BAG-9). With several of a tool, each has its buttons under
  Yours. No Use in a battle.
- **BAG-8** Food says what it gives ("+3 health, +100 energy") and has an Eat button (COOK-4; Drink for Coffee and Milk, COOK-7). A toast says
  what it added, and the card stays open for another until the last one is gone. When it would add nothing (COOK-5) or in a
  battle the button is off and says why.
- **BAG-10** Sell: how many (INV-10), then "Sell 3 for 15 Peachies", at the shop's own price (TOWN-3), from wherever the Bag is opened. It
  sells at once, without asking. A toast shows the shopkeeper's face, "+15 Peachies" and their catchphrase (TOWN-6). The card stays open
  for the rest until the last one is gone. A refusal says why and shows what's really there.
  *Why the same price as at the shop, and no asking first:* the user's choices (2026-12-24).
- **BAG-12** A tool has "Sell for 12 Peachies", what this very one pays now (TOWN-11), beside Use and Throw away. It asks first, with its uses left, and says so when a rune goes
  with it. Not in a battle.
  *Why it asks, when BAG-10 doesn't:* a tool sells for far less than it takes to get again. Claude's pick.
- **BAG-11** A shop's Sell button (TOWNUI-3) opens the Bag as a page of its own, "Sell to Gill", with the shop's banner and Back to the
  shop. Only what that shop buys shows, with the shopkeeper's chip locked on in place of All and Sell. With nothing they buy, their empty line.
- **BAG-9** What can be thrown away (ITEM-7) has "Throw away" on its card. It asks how many (each tool has its own button), then asks again
  in red: "Throw away 3 Sand?", "You can't get them back." Not in a battle.
- **BAG-5** If the backpack can't be read, the offline screen shows; with the database down, the
  closed message.

(BAG-3 is retired: the category chips, INV-11.)

## Profile

- **BAG-6** Profile's first tab (AVATAR-1) starts with a character card: your portrait (96 points, AVATAR-29) and your name with a
  pencil (ACCOUNT-6), "Level N"
  and the skill levels to the next (PLAYER-15). The farm's name and day count are on the farm page
  (FARMUI-1).
- **BAG-7** Under the card: your skills (SKILL), the last thing there.

## Ideas / not now

- None yet.
