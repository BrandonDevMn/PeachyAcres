# The avatar

Rule prefix: `AVATAR` · Code: `backend/src/shared/avatar.ts` (the colors and the wardrobe), `routes/character.ts` (`PUT /me/character/avatar`),
`frontend/src/components/AvatarTab.tsx`, `AvatarPicture.tsx` (standing still), `AvatarFigure.tsx` (moving), `AvatarScenes.tsx`
(the stages and shops), `src/avatar.ts` (the coloring), `src/avatarLook.ts` (dressing), `src/avatarArt.ts`, `src/avatarMoves.ts`, `src/toolUse.ts`,
`src/townLooks.ts`, `scripts/make-avatar.py`, `make-headwear.py`, `make-wear-icons.ts`, `make-stages.py`

Every player has an avatar: a full-body farmer they dress and color themselves, on Profile's second tab. It works, fights and shops in their place, and the
townspeople are made from the same pieces. All of it is in beta.

- **AVATAR-1** Everything here needs Beta features on (MISC-17). Then Profile has two tabs, Profile and Avatar, and opens on Profile. With it off there are no
  tabs, only what Profile has (BAG-6); fights show the profile picture, the action screens their banners and the shops their portraits;
  and the library doesn't mention the avatar. What was saved is kept.
  *Why:* the user's choice (2026-12-25), while the avatar grows.
- **AVATAR-2** The Avatar tab shows the player's farmer, whole, standing still, turned partway and facing right, in their outfit. Under it is the wardrobe
  (AVATAR-21), then Save.
- **AVATAR-3** Every farmer has the same body and face, and stands the same way, so everything fits everyone. The eyebrows are the hair's color.
- **AVATAR-4** There are 8 skin and 8 eye colors, 18 for hair and beards, and 24 for clothes and scarves (`AVATAR_COLORS`). Each has a name, which a screen
  reader says, and the chosen one is named beside its title, outlined and ticked, never shown by color alone.
- **AVATAR-5** A tap on a color, a thing to wear or the switch changes the farmer at once. Nothing is kept until Save, which is one button for the whole
  outfit and is off while nothing has changed. Switching tabs keeps what's been tapped; leaving Profile drops it.
- **AVATAR-6** A farmer who has never saved one has Tan skin, Brown eyes, Tousled brown hair, a peach Plaid shirt, denim Overalls, saddle-brown Boots, nothing
  else on, and Show armor on. Setup doesn't ask.
- **AVATAR-7** Saving is free and as often as the player likes, and everything in it is free: nothing to unlock. The outfit is one thing
  (`characters.avatar_look`, JSON). The server takes only what's on the lists (400 `invalid_avatar`). An older page that sends less keeps the rest as it was,
  and something saved that's no longer on a list is the default's.
- **AVATAR-8** The avatar changes nothing in the game and shows only to its own player, and only on its tab and where it does something (AVATAR-22 to AVATAR-24). The 21 profile pictures (PLAYER-2) stay where they are, apart from in
  fights and shops (AVATAR-22, AVATAR-24).
- **AVATAR-9** Pieces are colored on the phone, never one picture for each mix, and every layer is laid down once, when the outfit changes
  (`dress`). Every place that shows an avatar shares it. A piece's pictures are read only when somebody wears it, and the phone keeps the latest.
  *Why:* there are more mixes than could ever be drawn, moving a finished picture costs the same whatever it wears, and all the pieces at once would fill
  a phone's memory.
- **AVATAR-10** (device) The farmer is sharp, with no green, yellow or pink left at the edges, and changes color with no wait.
- **AVATAR-11** With no connection for its pictures, the farmer's card is empty, and the next visit tries again. A save that fails shows the
  offline screen.
- **AVATAR-12** The farmer and the section buttons stay in view, under the small title (SHELL-20), while the wardrobe scrolls.
  *Why:* without it the farmer is off the screen for most of what's chosen.

## What it wears

- **AVATAR-21** The wardrobe has seven sections, one open at a time: Body (skin and eyes), Hair, Headwear, Shirts, Pants, Shoes and Extras (beards, glasses and
  scarves). Each is a grid of buttons with a picture of the farmer wearing the thing and its name, and its colors under it. A beard's and a scarf's colors
  show while one is worn. There are 12 haircuts, 9 things for the head, 13 shirts, 13 pants and skirts, 13 pairs of shoes, 4 beards, glasses and a scarf
  (`WARDROBE`): the townspeople's, and a bob, a plain shirt, jeans and sneakers. Any goes with any.
- **AVATAR-19** Headwear is one thing at a time. A hat sits on the hair: its near brim in front, its far brim behind the head, a shadow under it, and no hair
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

- **AVATAR-22** In a fight, the avatar is where the profile picture was (BATTLEUI-1), facing the monster. It slashes with the Sword in use as each attack is sent,
  flinches when the monster's hit lands, whatever the turn was, hops when it's won and slumps when it's lost.
- **AVATAR-23** On Fishing, Mining and Foraging, the banner is an action stage: the same place with nobody in it, the farmer in it, and what they work on. The
  pickaxe hits a rock (Stone's picture) and the axe a pile of wood (Oak Wood's), which shake and chip as the swing lands; a cast's line lands in the
  pond with a ripple. Hops and slumps happen there.
- **AVATAR-24** In each of the 11 townspeople's places, the player's avatar stands on the left and the shopkeeper on the right, facing each other, inside the
  place's own banner. The card under it (TOWNUI-2) keeps the names, the work and the speech bubble, without the portraits. The townspeople are made from
  the wardrobe (`TOWN_LOOKS`), so a player can dress exactly like any of them. The casino's games and a guild's own hall have none.
  *Why:* the user's idea. Their colors are matched to the portraits, which stay in the library and everywhere else.

## Adding something to wear

Ask for it as art over the farmer's own picture, same pose, on magenta ([art.md](art.md)), so it lines up by itself: green skin, yellow hair, cyan beard, red top,
blue pants, gray shoes. Hats, glasses and scarves come alone on magenta, at the farmer's angle. Never draw or fix one by hand. No migration.

1. Save it in `frontend/art/avatar/people/` (or `clothes/`, `headwear/`, `extras/`), and name it in `make-avatar.py`, or its fit in `make-headwear.py`.
2. Run both, then `make-wear-icons.ts` for the buttons (its first lines say how).
3. Add a line to `WARDROBE`, or a color to `AVATAR_COLORS`. An id is saved with players: never rename or remove one.

## How the coloring works

`make-avatar.py` finds the source's plain colors and writes two pictures for each thing: the pieces, and one that says what each pixel is, how light it is, and how
much of it is outline. The phone colors by the second picture, never by hue, so buttons, trims and belts can't change.

## Ideas / not now

- A farmer on the bottom bar, on every page: built, then taken off by the user (2026-12-25). The Watering can's and Milk pail's moves were seen only there; they're kept
  for a stage on Plots, Barns, Coops and Kennels.
- Proper art before it leaves beta: a closed fist for holding tools, and separate legs.
- A stage's rock and wood that change with the mine's stage. Townspeople who wave, talk or react to a sale. A stage for watering, milking and eggs.
- Armor drawn at the farmer's angle: the item pictures face forward, so up close it looks a little flat.
- Earning or buying what it wears.
- Walking. A rune's glow on the tool in its hand. Facing left on the tab. Other players' avatars in guilds and Farmers.
- The bosses are 48 × 48, so the avatar is sharper than they are, side by side: sharper boss art.
