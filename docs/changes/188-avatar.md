# 188 Avatar

**Status:** Draft (Draft → Approved → deleted when built; git keeps it)
**Touches:** new `docs/ux/avatar.md` (AVATAR), `docs/ux/bag-and-you.md`, `docs/design/library.md` pages, `docs/ux/art.md`, `docs/INDEX.md`, migration 0045

## Goal

Every player gets an avatar: a full-body farmer they color themselves, on a new tab of Profile. It only stands there for now. It's the start of a
player picture that will later hold tools, wear hats and armor, and move, so it's built to grow.

## Rules

For the new `docs/ux/avatar.md`:

- **AVATAR-1** (new) Profile has two tabs, Profile and Avatar, and opens on Profile.
- **AVATAR-2** (new) The Avatar tab shows the player's farmer, whole, standing still, turned partway and facing right. Under it are three rows of
  swatches, Skin, Hair and Eyes, and Save.
- **AVATAR-3** (new) Every farmer has the same body, short tousled hair, blue overalls, peach plaid shirt and brown boots. Only the colors of the skin,
  the hair (eyebrows with it) and the eyes are the player's.
- **AVATAR-4** (new) There are 8 skin, 12 hair and 8 eye colors (`AVATAR_COLORS`, `shared/avatar.ts`). Each has a name, which a screen reader says, and
  the chosen one is outlined and ticked, never shown by color alone.
- **AVATAR-5** (new) A tap on a swatch colors the farmer at once. Nothing is kept until Save, which is off while nothing has changed. Switching tabs keeps
  what's been tapped; leaving Profile drops it.
- **AVATAR-6** (new) A farmer who has never saved one has Tan skin, Brown hair and Brown eyes. Setup doesn't ask.
- **AVATAR-7** (new) Saving is free and as often as the player likes. The server takes only ids on the list (400 `invalid_avatar`), all three at once.
- **AVATAR-8** (new) The avatar changes nothing in the game and shows only on its tab, to its own player. The 21 profile pictures (PLAYER-2) stay where
  they are.
- **AVATAR-9** (new) One picture is colored on the phone, never one picture for each mix.
  *Why:* 8 × 12 × 8 is 768 mixes, and hats and tools would multiply it.
- **AVATAR-10** (device) The farmer is sharp, with no green, yellow or pink left at the edges, and changes color with no wait.

For `docs/ux/bag-and-you.md`:

- **BAG-6** (changed) The Profile tab (AVATAR-1) starts with a character card: … (the rest as it is)
- **BAG-7** (changed) Under the card: your skills (SKILL), the last thing on the tab.

## Numbers

None for `balance.ts`: colors are looks. All of these, their names and the default are Claude's picks, for the user to approve.

### Skin

| Id | Name | Shadow | Main | Light |
| -- | ---- | ------ | ---- | ----- |
| `porcelain` | Porcelain | #dba08c | #fbdcc8 | #fff0e6 |
| `peach` | Peach | #d9967a | #f8cfae | #ffe6cf |
| `honey` | Honey | #c5854f | #ecb981 | #fbd6a8 |
| `tan` | Tan | #a9693f | #d99b66 | #efbd8b |
| `caramel` | Caramel | #87502c | #bd7f4d | #dba271 |
| `brown` | Brown | #64371f | #96603d | #b98058 |
| `umber` | Umber | #472716 | #74472e | #97654a |
| `deep` | Deep | #2e1810 | #5c3828 | #85584a |

### Hair

| Id | Name | Shadow | Main | Light |
| -- | ---- | ------ | ---- | ----- |
| `black` | Black | #1d1a24 | #38333f | #5a5364 |
| `dark-brown` | Dark brown | #2e1a12 | #523222 | #775038 |
| `brown` | Brown | #4a2a1a | #7a4a2b | #a56d42 |
| `auburn` | Auburn | #5a2015 | #8f3a24 | #b85c3c |
| `red` | Red | #8c2f16 | #c9502a | #ec7e4a |
| `blonde` | Blonde | #b17a25 | #e8bd55 | #fbe08c |
| `platinum` | Platinum | #b9a27a | #ebdcb8 | #fbf4de |
| `silver` | Silver | #7f7f90 | #bdbdca | #ececf2 |
| `pink` | Pink | #b04474 | #ee86ac | #ffc0d6 |
| `lilac` | Lilac | #6d4f9c | #a988d4 | #d2bcef |
| `blue` | Blue | #244f8c | #4a8acb | #8cbfee |
| `green` | Green | #2c6148 | #569a70 | #93c99f |

### Eyes

| Id | Name | Shadow | Main | Light |
| -- | ---- | ------ | ---- | ----- |
| `dark-brown` | Dark brown | #1f100a | #48291a | #6d4630 |
| `brown` | Brown | #3c2110 | #7d4c28 | #a5713f |
| `amber` | Amber | #7a4510 | #c8822a | #eab458 |
| `green` | Green | #1c4527 | #3f8f4c | #70b970 |
| `blue` | Blue | #17355f | #3578c0 | #66a8e6 |
| `gray` | Gray | #363d48 | #6f7b8a | #9aa6b4 |
| `violet` | Violet | #3f2468 | #7a4fb5 | #a985da |
| `rose` | Rose | #6e1f3c | #b84a70 | #dd86a2 |

## Tech notes

- **Art:** the user's master picture is in (`frontend/art/avatar/farmer.png`): green skin, yellow hair, purple eyes, on magenta. A script cuts it out, cleans the
  edges and writes `public/avatar/`, with masks saying which pixels are skin, hair and eyes. The phone colors by mask, not by hue, so clothes can
  never change.
- **Database:** migration 0045 adds three empty columns to `characters` (`avatar_skin`, `avatar_hair`, `avatar_eyes`). Empty means AVATAR-6. Additive,
  and the live code ignores them. Check the number again before building: another session works on `main` too.
- **API:** `avatar` added to the character's answer, and a new `PUT /me/character/avatar`. Older pages ignore both (BE-7). Only the session's own
  farmer (BE rules). Deleting a farmer deletes it with the row.
- **Tabs** are the ones the News Board and town use (`Tabs.tsx`).
- **Library:** Profile's page in Shelf Help says what the Avatar tab does (LIB-3).

## Acceptance

Screenshots from the iPhone of both Profile tabs, and of the avatar with Deep skin and with Platinum hair (AVATAR-10). Close the game, open it again, and the
saved colors are still there.

## Later, each its own change

- A pickaxe swing, tested roughly on 2026-12-25: the arm moves at the shoulder and elbow, and the game's own pickaxe pictures fit the hand. It needs the
  farmer in parts: the body with no arms, and each arm as a sleeve and a forearm with a closed fist. Ask for separate legs at the same time.
- Other tools, walking and talking. Hats, clothes and armor on the avatar. More hairstyles. Facing left.
- The avatar in battles. The bosses are 48 × 48, so it looks too sharp beside them: sharper boss art, or a shrunken farmer.

## Open questions

- Are the swatches right, and is Tan, Brown and Brown the right default?
