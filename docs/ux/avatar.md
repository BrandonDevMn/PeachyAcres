# The avatar

Rule prefix: `AVATAR` · Code: `backend/src/shared/avatar.ts` (the colors and headwear), `routes/character.ts` (`PUT /me/character/avatar`),
`frontend/src/components/AvatarTab.tsx`, `AvatarPicture.tsx`, `BarAvatar.tsx`, `src/avatar.ts` (the coloring), `src/avatarLook.ts`
(dressing), `src/avatarArt.ts`, `src/avatarMoves.ts`, `src/toolUse.ts`, `scripts/make-avatar.py`, `scripts/make-headwear.py`

Every player has an avatar: a full-body farmer they color themselves, on Profile's second tab.

- **AVATAR-1** Profile has two tabs, Profile and Avatar, and opens on Profile.
- **AVATAR-2** The Avatar tab shows the player's farmer, whole, standing still, turned partway and facing right, in their outfit. Under it are three
  rows of swatches, Skin, Hair and Eyes, then Headwear (AVATAR-19), Show armor (AVATAR-20) and Save.
- **AVATAR-3** Every farmer has the same body, short tousled hair, blue overalls, peach plaid shirt and brown boots. Only the colors of the skin,
  the hair (eyebrows with it) and the eyes are the player's.
- **AVATAR-4** There are 8 skin, 12 hair and 8 eye colors (`AVATAR_COLORS`). Each has a name, which a screen reader says, and
  the chosen one is outlined and ticked, never shown by color alone.
- **AVATAR-5** A tap on a swatch, a hat or the switch changes the farmer at once. Nothing is kept until Save, which is off while nothing has changed. Switching tabs keeps
  what's been tapped; leaving Profile drops it.
- **AVATAR-6** A farmer who has never saved one has Tan skin, Brown hair, Brown eyes, no headwear, and Show armor on. Setup doesn't ask.
- **AVATAR-7** Saving is free and as often as the player likes, and everything in it is for everyone: nothing to unlock. The outfit is one thing
  (`characters.avatar_look`, JSON). The server takes only what's on the lists (400 `invalid_avatar`). A page that sends only colors keeps what's worn, and
  something saved that's no longer on a list is the default's.
- **AVATAR-8** The avatar changes nothing in the game and shows only to its own player: on its tab and, in beta, on the bar (AVATAR-13). The 21 profile pictures (PLAYER-2) stay where
  they are.
- **AVATAR-9** One picture is colored on the phone, never one picture for each mix, and every layer is laid down once, when the outfit changes
  (`dress`). The tab and the bar share it.
  *Why:* 8 × 12 × 8 is 768 mixes before any clothes, and moving a finished picture costs the same whatever it wears.
- **AVATAR-10** (device) The farmer is sharp, with no green, yellow or pink left at the edges, and changes color with no wait.
- **AVATAR-11** With no connection for its pictures, the farmer's card is empty, and the next visit tries again. A save that fails shows the
  offline screen.
- **AVATAR-12** The farmer stays in view, under the small title (SHELL-20), while the swatches scroll.
  *Why:* eyes are the last row, and without it the face is off the screen when they're chosen.

## What it wears

- **AVATAR-19** Headwear is None, the Straw hat or the Jack-o'-lantern (`HEADWEAR`), one at a time. A hat sits on the hair: its near brim in front, its far
  brim behind the head, a shadow under it, and no hair above it. A mask replaces the head: no hair, face, eyes or blink.
- **AVATAR-20** With Show armor on, the farmer wears the armor in use (SKILL-13) over the clothes, in any tier, from the armor's own picture. With none
  in use, or the switch off, it's the overalls. It only shows: hiding it doesn't take the armor off. No glow for a rune yet.
  *How:* every armor's picture has the same shape, so one fit serves all ten (`fitArmor`).

## On the bar (beta)

- **AVATAR-13** With Beta features on (MISC-17), the player's farmer stands on the right of the bottom bar, facing left, in their saved colors, on every
  page with the bar. It breathes, and blinks now and then, but not during a move. It covers what's behind it, always.
  *Why always:* the user's choice for the beta, over stepping aside on busy pages. Settle it before it leaves beta.
- **AVATAR-14** It uses the tool in use (SKILL-13), with that tool's picture, as each action is sent: a swing for the Pickaxe and Axe, a cast for the
  Fishing pole, a pour for the Watering can (planting too), a dip and lift for the Milk pail (milk, eggs and dogs), a slash for the Sword. An
  "all" button is one move. The arm goes up behind the farmer, never past its face. A move is shorter than Auto's pause between goes (`MOVE_MS`), and never holds the game up. No glow for a rune yet.
- **AVATAR-15** After the move it hops when the action found something and slumps, low and for a second, when it found nothing. Watering hops for a fruit and never slumps, and
  a fight hops only when it's won. A refused action has neither.
- **AVATAR-16** Tapping it makes it hop. What's behind it can't be tapped there.
- **AVATAR-17** With Reduce motion on (MISC-29) it stands still: no breathing, blinks, hops or slumps, and it only holds the tool for as long as a move.
- **AVATAR-18** (device) It moves smoothly, on a swing with Auto too, and its feet stay on the bar.

*How:* `make-avatar.py` cuts the near arm off the picture in two pieces, sleeve and forearm, and patches the side behind it from the shirt and overalls
beside it. They turn at the shoulder and the elbow, under the armor's shoulder. Standing still, it's the user's picture untouched.
`apiFetch` says which tool an action uses.

## Adding a hat or a mask

Ask for it alone on magenta, at the farmer's angle, with the farmer's picture attached ([art.md](art.md)). Save it in
`frontend/art/avatar/headwear/<id>.png`, add its fit to `make-headwear.py` and run it, then add a line to `HEADWEAR`. No migration.

## How the coloring works

`make-avatar.py` finds the source's green skin, yellow hair and purple eyes and writes two pictures: the farmer, and one that says which part each
pixel is, how light it is, and how much of it is outline. The phone colors by the second picture, never by hue, so clothes can't change.

## Ideas / not now

- Proper art before the bar leaves beta: the farmer in parts, the body with no arms, and each arm as a sleeve and a forearm with a closed fist. Ask for
  separate legs at the same time.
- Clothes to mix, agreed with the user (2026-12-25): a bob, a plain shirt, jeans and sneakers, in colors. Their pictures are in
  `frontend/art/avatar/clothes/` and line up with the farmer to the pixel.
- Armor drawn at the farmer's angle: the item pictures face forward, so up close it looks a little flat.
- Earning or buying what it wears.
- Walking and talking. A rune's glow on the tool in its hand. Facing left on the tab.
- The avatar in battles. The bosses are 48 × 48, so it looks too sharp beside them: sharper boss art, or a shrunken farmer.
