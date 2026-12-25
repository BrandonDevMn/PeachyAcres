# The avatar

Rule prefix: `AVATAR` · Code: `backend/src/shared/avatar.ts` (the colors), `routes/character.ts` (`PUT /me/character/avatar`),
`frontend/src/components/AvatarTab.tsx`, `AvatarPicture.tsx`, `BarAvatar.tsx`, `src/avatar.ts` (the coloring), `src/avatarMoves.ts`,
`src/toolUse.ts`, `scripts/make-avatar.py`

Every player has an avatar: a full-body farmer they color themselves, on Profile's second tab.

- **AVATAR-1** Profile has two tabs, Profile and Avatar, and opens on Profile.
- **AVATAR-2** The Avatar tab shows the player's farmer, whole, standing still, turned partway and facing right. Under it are three rows of
  swatches, Skin, Hair and Eyes, and Save.
- **AVATAR-3** Every farmer has the same body, short tousled hair, blue overalls, peach plaid shirt and brown boots. Only the colors of the skin,
  the hair (eyebrows with it) and the eyes are the player's.
- **AVATAR-4** There are 8 skin, 12 hair and 8 eye colors (`AVATAR_COLORS`). Each has a name, which a screen reader says, and
  the chosen one is outlined and ticked, never shown by color alone.
- **AVATAR-5** A tap on a swatch colors the farmer at once. Nothing is kept until Save, which is off while nothing has changed. Switching tabs keeps
  what's been tapped; leaving Profile drops it.
- **AVATAR-6** A farmer who has never saved one has Tan skin, Brown hair and Brown eyes. Setup doesn't ask.
- **AVATAR-7** Saving is free and as often as the player likes. The server takes only ids on the list (400 `invalid_avatar`), all three at once.
- **AVATAR-8** The avatar changes nothing in the game and shows only to its own player: on its tab and, in beta, on the bar (AVATAR-13). The 21 profile pictures (PLAYER-2) stay where
  they are.
- **AVATAR-9** One picture is colored on the phone, never one picture for each mix.
  *Why:* 8 × 12 × 8 is 768 mixes, and hats and tools would multiply it.
- **AVATAR-10** (device) The farmer is sharp, with no green, yellow or pink left at the edges, and changes color with no wait.
- **AVATAR-11** With no connection for its pictures, the farmer's card is empty, and the next visit tries again. A save that fails shows the
  offline screen.
- **AVATAR-12** The farmer stays in view, under the small title (SHELL-20), while the swatches scroll.
  *Why:* eyes are the last row, and without it the face is off the screen when they're chosen.

## On the bar (beta)

- **AVATAR-13** With Beta features on (MISC-17), the player's farmer stands on the right of the bottom bar, facing left, in their saved colors, on every
  page with the bar. It breathes, and blinks now and then. It covers what's behind it, always.
  *Why always:* the user's choice for the beta, over stepping aside on busy pages. Settle it before it leaves beta.
- **AVATAR-14** It uses the tool in use (SKILL-13), with that tool's picture, as each action is sent: a swing for the Pickaxe and Axe, a cast for the
  Fishing pole, a pour for the Watering can (planting too), a dip and lift for the Milk pail (milk, eggs and dogs), a slash for the Sword. An
  "all" button is one move. A move is shorter than Auto's pause between goes (`MOVE_MS`), and never holds the game up. No glow for a rune yet.
- **AVATAR-15** After the move it hops when the action found something and slumps when it found nothing. Watering hops for a fruit and never slumps, and
  a fight hops only when it's won. A refused action has neither.
- **AVATAR-16** Tapping it makes it hop. What's behind it can't be tapped there.
- **AVATAR-17** With Reduce motion on (MISC-29) it stands still: no breathing, blinks, hops or slumps, and it only holds the tool for as long as a move.
- **AVATAR-18** (device) It moves smoothly, on a swing with Auto too, and its feet stay on the bar.

*How:* `make-avatar.py` cuts the near arm off the picture in two pieces, sleeve and forearm, and patches the side behind it from the shirt and overalls
beside it. They turn at the shoulder and the elbow. Standing still, it's the user's picture untouched. `apiFetch` says which tool an action uses.

## How the coloring works

`make-avatar.py` finds the source's green skin, yellow hair and purple eyes and writes two pictures: the farmer, and one that says which part each
pixel is, how light it is, and how much of it is outline. The phone colors by the second picture, never by hue, so clothes can't change.

## Ideas / not now

- Proper art before the bar leaves beta: the farmer in parts, the body with no arms, and each arm as a sleeve and a forearm with a closed fist. Ask for
  separate legs at the same time.
- Walking and talking. A rune's glow on the tool in its hand. Hats, clothes and armor on the avatar. More hairstyles. Facing left.
- The avatar in battles. The bosses are 48 × 48, so it looks too sharp beside them: sharper boss art, or a shrunken farmer.
