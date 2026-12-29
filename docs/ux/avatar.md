# The avatar

Rule prefix: `AVATAR` · Code: `backend/src/shared/avatar.ts` (the colors, the body and the clothes), `routes/character.ts` (`PUT /me/character/avatar`),
`routes/avatars.ts` (everyone's looks, and what's worn), `frontend/src/components/AvatarTab.tsx`, `OutfitEditor.tsx`, `AvatarHead.tsx` (portraits), `AvatarPicture.tsx` (standing still), `AvatarFigure.tsx` (moving), `AvatarScenes.tsx`
(the stages and shops), `src/avatar.ts` (the coloring), `src/avatarLook.ts` (dressing), `src/avatarArt.ts`, `src/avatarMoves.ts`, `src/toolUse.ts`,
`src/townLooks.ts`, `scripts/make-avatar.py`, `make-headwear.py`, `make-wear-icons.ts`, `make-stages.py`

Every player has an avatar: a full-body farmer. Their body is the player's to change; what they wear is things they own. It's how everyone sees them, it works,
fights and shops in their place, and the townspeople are made from the same pieces.

- **AVATAR-1** Profile has three tabs, Profile, Avatar and Wardrobe, and opens on Profile.
- **AVATAR-2** The Avatar tab shows the player's farmer, whole, standing still, turned partway and facing right, in what they wear. Under it is their body, in
  three sections: Body (skin and eyes), Hair (the cut and its color) and Beard, whose color shows while there is one. Then Save. It's free, and as often as
  the player likes. Setup has the same sections (PLAYER-2).
- **AVATAR-3** Every farmer has the same body and face, and stands the same way, so everything fits everyone. The eyebrows are the hair's color.
- **AVATAR-4** There are 8 skin and 8 eye colors, and 18 for hair and beards (`AVATAR_COLORS`), 13 haircuts and 4 beards. Each has a name, which a screen
  reader says, and the chosen one is named beside its title, outlined and ticked, never shown by color alone. Clothes share 24 more (AVATAR-30).
- **AVATAR-5** A tap on a color, a thing to wear or the switch changes the farmer at once. Nothing is kept until Save, which each tab has for its own changes, and
  which is off while nothing has changed. Switching tabs keeps what's been tapped; leaving Profile drops it.
- **AVATAR-6** A farmer who has never saved one has Tan skin, Brown eyes, Tousled brown hair, no beard, the starter clothes (AVATAR-27), and Show armor on. A
  farmer from before avatars stays like that until they change it; nobody is asked.
- **AVATAR-7** The look is one thing (`characters.avatar_look`, JSON). The server takes only what's on the lists (400 `invalid_avatar`) and only clothes the
  player owns (AVATAR-21). An older page that sends less keeps the rest as it was, and something saved that's no longer on a list is the default's.
- **AVATAR-8** Everyone sees everyone's avatar, in what they wear, wherever there's a picture of a farmer (AVATAR-29). It changes nothing in the game.
- **AVATAR-9** Pieces are colored on the phone, never one picture for each mix, and every layer is laid down once, when the outfit changes
  (`dress`). Every place that shows an avatar shares it. A piece's pictures are read only when somebody wears it, and the phone keeps the latest.
  *Why:* there are more mixes than could ever be drawn, moving a finished picture costs the same whatever it wears, and all the pieces at once would fill
  a phone's memory.
- **AVATAR-29** Wherever there's a picture of a farmer, it's their avatar from the shoulders up, hair or hat included: Profile's card, "Who's playing?", a guild's
  members and their pages, the week's top givers, the Admin list, and the toast of a new level. Armor shows if theirs is on show.
  *Why:* the user's choice over the whole body, which can't be made out in a list.
- **AVATAR-10** (device) The farmer is sharp, with no green, yellow or pink left at the edges, and changes color with no wait.
- **AVATAR-11** With no connection for its pictures, the farmer's card is empty, and the next visit tries again. A save that fails shows the
  offline screen.
- **AVATAR-12** The farmer and the section buttons stay in view, under the small title (SHELL-20), while the rest scrolls.
  *Why:* without it the farmer is off the screen for most of what's chosen.

## What it wears

- **AVATAR-26** Clothes are items: 6 for the head, 14 shirts, 9 pants and skirts, 10 pairs of shoes, 2 pairs of glasses and a scarf in the Core set (TOWN-9), and the
  Jack-o'-lantern (`CLOTHES`). They're the townspeople's, and a plain shirt, jeans and sneakers. Any goes with any, and each has its own shape, whatever its color.
  *Why:* a piece that only differed by color would be one the player already has (the user's choice, 2026-12-26). Compare new ones in one color before adding them.
- **AVATAR-30** A thing they wear can be any of 24 colors, free: the Wardrobe has them under it. It comes in one of its own, which is picked until another is. Trims
  never change: ribbons, buckles, buttons, a goggles' glass. The color is kept for each piece (`dyes`, by item, in the look), so changing clothes doesn't lose it, and it's the
  player's, not the item's: a piece given away is in the color it comes in, and two of the same can't be two colors. Everyone else is sent only the ones that show.
- **AVATAR-27** Every farmer starts with the Plaid Shirt, Overalls and Boots. Taylor Hemmings sells the rest (TOWN-8). Farmers from
  before get them the first time they play (`routes/convert.ts`), and an outfit from when clothes were free goes back to them.
- **AVATAR-21** The Wardrobe tab has five sections, one open at a time: Headwear, Shirts, Pants, Shoes and Extras (glasses and the scarf). Each is a grid of what
  the player owns, a picture of a farmer wearing it and its name; one is enough to wear it. Shirts, pants and shoes are always worn, the rest can be None. The
  server refuses what they don't own (409 `not_owned`), and the tab says so.
- **AVATAR-28** Clothes are in the Bag too, under a Clothes chip. They can be mailed, put in a guild chest or thrown away (ITEM-7), but not the last one of
  something being worn (409 `being_worn`): it isn't offered, and its card says "You're wearing it". An admin can't take it off either. Taylor buys them back (TOWN-10).
  *Why:* giving away the pants they have on would leave a farmer with none.
- **AVATAR-19** Headwear is one thing at a time: the Straw, Rain and Wizard Hats, the Aviator and Captain's Caps, Goggles or the Jack-o'-lantern. A hat sits on the hair: its near brim in front, its far brim behind the head, a shadow under it, and no hair
  above it. Goggles lie on the hair and hide nothing. A mask, the Jack-o'-lantern, replaces the head: no hair, face, beard, glasses, eyes or blink.
- **AVATAR-20** With Show armor on (under Shirts), the farmer wears the armor in use (SKILL-13) over the clothes, in any tier, from the armor's own picture, and
  under a scarf. With none in use, or the switch off, it's the clothes. It only shows: hiding it doesn't take the armor off. No glow for a rune yet.
  *How:* every armor's picture has the same shape, so one fit serves all ten (`fitArmor`).

## How it moves

(AVATAR-13 and AVATAR-16 are retired: a farmer on the bottom bar.)
- **AVATAR-25** On the stages, in fights and in the shops, an avatar breathes, and blinks now and then, but not during a move.
- **AVATAR-14** It uses the tool in use (SKILL-13), with that tool's picture, as each action is sent: a swing for the Pickaxe and Axe, a cast for the
  Fishing pole, a pour for the Watering can (planting too), a dip and lift for the Milk pail (milk, eggs and dogs), a slash for the Sword. An
  "all" button is one move. The arm goes up behind the farmer, never past its face. A move is shorter than Auto's pause between goes (`MOVE_MS`), and never holds the game up. No glow for a rune yet.
- **AVATAR-15** After the move it hops when the action found something and slumps, low and for a second, when it found nothing. Watering hops for a fruit and never slumps.
  Fights are AVATAR-22. A refused action has neither.
- **AVATAR-17** With Reduce motion on (MISC-29) every avatar stands still: no breathing, blinks, hops, slumps or flinches, and it only holds the tool for
  as long as a move. Nothing on a stage shakes or flies.
- **AVATAR-18** (device) It moves smoothly, on a swing with Auto too, and its feet stay on the ground.

*How:* `make-avatar.py` cuts the near arm off every shirt in two pieces, sleeve and forearm, and patches the side behind it from the shirt and the pants
beside it. They turn at the shoulder and the elbow, under the armor's shoulder. Standing still, it's the user's picture untouched.
`apiFetch` says which tool an action uses, and how it went (`reactionTo`).

## Where it stands in for you

- **AVATAR-22** In a fight, the avatar stands on the left (BATTLEUI-1), facing the monster. It slashes with the Sword in use as each attack is sent,
  flinches when the monster's hit lands, whatever the turn was, hops when it's won and slumps when it's lost.
- **AVATAR-23** On Fishing, Mining and Foraging, the banner is an action stage: the same place with nobody in it, the farmer in it, and what they work on. The
  pickaxe hits a rock (Stone's picture) and the axe a pile of wood (Oak Wood's), which shake and chip as the swing lands; a cast's line lands in the
  pond with a ripple. Hops and slumps happen there.
- **AVATAR-24** In each of the 12 townspeople's places, the player's avatar stands on the left and the shopkeeper on the right, facing each other, inside the
  place's own banner. The card under it (TOWNUI-2) has the names, the work and the speech bubble. The townspeople are made from
  the players' pieces (`TOWN_LOOKS`), so a player with their clothes can look exactly like any of them; some wear the same piece in different colors. The casino's games and a guild's own hall have none.
  *Why:* the user's idea. Their colors are matched to the portraits, which stay in the library and everywhere else.

## Adding something to wear

Ask for it as art over the farmer's own picture, same pose, on magenta ([art.md](art.md)), so it lines up by itself: green skin, yellow hair, cyan beard, red top,
blue pants, gray shoes. Hats, glasses and scarves come alone on magenta, at the farmer's angle; `CLOTH` in `make-headwear.py` says which of its hues take a color. Never draw or fix one by hand. No migration.

1. Save it in `frontend/art/avatar/people/` (or `clothes/`, `headwear/`, `extras/`), and name it in `make-avatar.py`, or its fit in `make-headwear.py`.
2. Run both, then `make-wear-icons.ts` for the buttons and the Bag (its first lines say how).
3. Add a line to `WARDROBE`, with the color it comes in and its set (Core when not said), or a color to `AVATAR_COLORS`. That makes it an item; give it a line in `src/wiki/lines.ts` (LIB-15). An id is saved with players: never rename or remove one.

## How the coloring works

`make-avatar.py` finds the source's plain colors and writes two pictures for each thing: the pieces, and one that says what each pixel is, how light it is, and how
much of it is outline. The phone colors by the second picture, never by hue, so buttons, trims and belts can't change. Headwear and glasses keep
their own paint in the first picture, shown as it is in the color they come in; for another, the second covers all of it (`tint`'s `painted`).

## Ideas / not now

- A farmer on the bottom bar, on every page: built, then taken off by the user (2026-12-25). The Watering can's and Milk pail's moves were seen only there; they're kept
  for a stage on Plots, Barns, Coops and Kennels.
- Better art for moving: a closed fist for holding tools, and separate legs.
- A stage's rock and wood that change with the mine's stage. Townspeople who wave, talk or react to a sale. A stage for watering, milking and eggs.
- Armor drawn at the farmer's angle: the item pictures face forward, so up close it looks a little flat.
- More ways to get clothes: the workbench, rare finds or rewards. Trying a piece on in the shop.
- Walking. A rune's glow on the tool in its hand. Facing left on the tab.
- The bosses are 48 × 48, so the avatar is sharper than they are, side by side: sharper boss art.
