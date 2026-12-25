# The avatar

Rule prefix: `AVATAR` · Code: `backend/src/shared/avatar.ts` (the colors), `routes/character.ts` (`PUT /me/character/avatar`),
`frontend/src/components/AvatarTab.tsx`, `AvatarPicture.tsx`, `src/avatar.ts` (the coloring), `scripts/make-avatar.py`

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
- **AVATAR-8** The avatar changes nothing in the game and shows only on its tab, to its own player. The 21 profile pictures (PLAYER-2) stay where
  they are.
- **AVATAR-9** One picture is colored on the phone, never one picture for each mix.
  *Why:* 8 × 12 × 8 is 768 mixes, and hats and tools would multiply it.
- **AVATAR-10** (device) The farmer is sharp, with no green, yellow or pink left at the edges, and changes color with no wait.
- **AVATAR-11** With no connection for its pictures, the farmer's card is empty, and the next visit tries again. A save that fails shows the
  offline screen.
- **AVATAR-12** The farmer stays in view, under the small title (SHELL-20), while the swatches scroll.
  *Why:* eyes are the last row, and without it the face is off the screen when they're chosen.

## How the coloring works

`make-avatar.py` finds the source's green skin, yellow hair and purple eyes and writes two pictures: the farmer, and one that says which part each
pixel is, how light it is, and how much of it is outline. The phone colors by the second picture, never by hue, so clothes can't change.

## Ideas / not now

- A pickaxe swing, tested roughly on 2026-12-25: the arm moves at the shoulder and elbow, and the game's own pickaxe pictures fit the hand. It needs the
  farmer in parts: the body with no arms, and each arm as a sleeve and a forearm with a closed fist. Ask for separate legs at the same time.
- Other tools, walking and talking. Hats, clothes and armor on the avatar. More hairstyles. Facing left.
- The avatar in battles. The bosses are 48 × 48, so it looks too sharp beside them: sharper boss art, or a shrunken farmer.
