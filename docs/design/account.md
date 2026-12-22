# Account

Rule prefix: `ACCOUNT` · Code: `frontend/src/components/SignInScreen.tsx`, `ProfileScreen.tsx`,
`SettingsScreen.tsx`, `FarmerPicker.tsx`, `InfoScreen.tsx`, `frontend/src/share.ts`, `backend/src/routes/account.ts`, `routes/farmers.ts`,
`routes/character.ts` · Server side of sign-in: [tech/backend.md](../tech/backend.md) (BE-19 to
BE-23) · Screens: [ux/onboarding.md](../ux/onboarding.md)

A passkey holds up to `balance.account.maxFarmers` farmers, like profiles, each with their own farm: no
email, no password, nothing personal. From Profile and Settings players change their name and
picture, switch farmers, log out, see build details, delete a farmer, and share the game.

## Signing in

- **ACCOUNT-1** "Create my farm" makes a new farm and a passkey for it, signs in and goes on to
  character setup. "Sign in" asks the device for an existing Peachy Acres passkey and opens its farmer (ACCOUNT-19).
- **ACCOUNT-2** While a sign-in runs both buttons are disabled, so one tap makes one farm.
- **ACCOUNT-3** A failure keeps the player on the sign-in screen with one line: cancelled ("Sign-in
  was cancelled."), no passkey or rejected ("That passkey didn't work. Try again or create a
  farm."), no passkey support ("This device can't use passkeys."). The next try clears it. A
  network failure shows the offline screen (FE-13).
- **ACCOUNT-4** A player who is signed in goes straight to the game with no passkey prompt.
- **ACCOUNT-5** (device) Create a farm in the installed app, close and reopen it (no prompt),
  remove and reinstall it, then Sign in with Face ID: the same farm opens. The installed app's
  storage is separate from Safari's.

## Profile

- **ACCOUNT-6** Profile (the launcher's Profile tile, under the character card and skills) shows the name in a name field (PLAYER rules,
  with a dice for a suggestion) and the character pictures with the current one outlined. "Save
  changes" stays disabled until something differs from what's saved.
- **ACCOUNT-7** Saving changes the name, the picture or both (keeping your own name is allowed),
  says "Saved." and updates the page title. The old name is free for others at once.
- **ACCOUNT-8** A name someone else has is refused (409 `name_taken` with a fresh suggestion);
  the page says so, keeps your name, and Save waits until it changes. Nothing changes on the server.

## Settings

- **ACCOUNT-9** Settings has an "About" section (Info: "Build details"; Source code: "See how the
  game is made"), two rows of the same size, and an "Account" section: Switch farmer ("Play another,
  or start a new one"), "Log out", and, with a gap above it, "Delete this farmer" with "Erases this
  farmer, their farm and backpack. Your other farmers stay." under it.
- **ACCOUNT-10** Info shows the build stamps of the game (frontend) and the server (backend), as
  "Dec 18, 2026, 3:42 PM · 6ead015" in the phone's timezone, "Development build" for a local
  build, or "unknown" when the server can't be reached (FE-19).
- **ACCOUNT-11** Source code links to https://github.com/BrandonDevMn/PeachyAcres and opens outside
  the game (in the installed iPhone app, iOS's Safari panel).

- **ACCOUNT-18** "Log out" asks first: "Log out?" / "Your farm stays saved. You'll need your Peachy Acres
  passkey to sign in again." with "Log out" and "Keep playing". It ends this phone's session and shows
  the sign-in screen. Nothing on any farm changes, and other phones stay signed in.

## Farmers

- **ACCOUNT-19** The game opens on the farmer last played on that phone. After "Sign in", a passkey with
  more than one farmer asks "Who's playing?" first; with one, it goes straight in.
- **ACCOUNT-20** Switch farmer opens "Who's playing?": a tile for each farmer, two to a row, oldest
  first, with their picture, name, farm and level; the current one is outlined and says "Playing now".
  Tapping another opens the game again as them; tapping the current one goes back to Settings. A
  farmer of another passkey is 404.
- **ACCOUNT-21** "New farmer", the last tile, goes to character setup (PLAYER). Its first step has "Back to your
  farmers" when there are others. A farmer left before they have a character isn't listed or
  counted, and "New farmer" carries on with that one.
- **ACCOUNT-22** With `balance.account.maxFarmers` farmers there's no New farmer tile, and the server
  refuses another: 409 `farmers_full`.
- **ACCOUNT-23** Farmers share only the passkey: everything in the game, admin rights included, belongs to
  one of them. They can be in the same guild and use its chest (the user's choice).

## Deleting a farmer

- **ACCOUNT-12** "Delete this farmer" opens a sheet: "Delete {farmer} and {farm}?" / "This erases this
  farmer, their farm and everything in their backpack. It cannot be undone." with "Delete this
  farmer" (red) and "Keep playing". Keep playing, tapping outside or Escape erases nothing.
- **ACCOUNT-13** Deleting erases every row belonging to this farm and the farm itself in one write. No
  other farm is touched (BE-11). With other farmers left, the session and the passkey move to the
  oldest of them. With none, the sessions and the passkey record go too, the cookie is cleared and the
  old session gets 401. Works for a farm that never finished setup.
- **ACCOUNT-14** Afterwards, with other farmers left: "Who's playing?". With none: "Your farm is gone." /
  "To finish, remove the Peachy Acres passkey from your phone: Settings, Passwords, Peachy Acres." and
  "Start over", which goes to sign-in. A failed delete shows the offline screen and nothing is
  half-deleted.
  *Why the instructions:* the game can't remove the passkey from the phone; if the player keeps it,
  "Sign in" gets "That passkey didn't work."

## Inviting a friend

- **ACCOUNT-15** The launcher's Share tile (SHELL-14) opens the phone's share sheet at once, with only
  the site's own address: no title and no message. The launcher closes and the page stays.
- **ACCOUNT-16** Closing the share sheet does nothing. With no share sheet, the link is copied and a
  toast says "Link copied". A real failure says "Couldn't share" in a toast. Tapping again while the
  sheet is open does nothing.
- **ACCOUNT-17** The link is the same for everyone: no farm name, player id or referral code, and
  the server isn't told.

## Ideas / not now

- A second passkey for the same farmers; account recovery (ruled out: no personal data).
