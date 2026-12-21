# Account

Rule prefix: `ACCOUNT` · Code: `frontend/src/components/SignInScreen.tsx`, `ProfileScreen.tsx`,
`SettingsScreen.tsx`, `InfoScreen.tsx`, `ShareButton.tsx`, `backend/src/routes/account.ts`,
`routes/character.ts` · Server side of sign-in: [tech/backend.md](../tech/backend.md) (BE-19 to
BE-23) · Screens: [ux/onboarding.md](../ux/onboarding.md)

A player is a farm with one passkey: no email, no password, nothing personal. From Profile and
Settings they can change their name and picture, see build details, delete everything, and invite a friend.

## Signing in

- **ACCOUNT-1** "Create my farm" makes a new farm and a passkey for it, signs in and goes on to
  character setup. "Sign in" asks the device for an existing Peachy Acres passkey and opens its farm.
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
  game is made") and an "Account" section ("Delete my character", with "Erases your character,
  farm and backpack." under it).
- **ACCOUNT-10** Info shows the build stamps of the game (frontend) and the server (backend), as
  "Dec 18, 2026, 3:42 PM · 6ead015" in the phone's timezone, "Development build" for a local
  build, or "unknown" when the server can't be reached (FE-19).
- **ACCOUNT-11** Source code links to https://github.com/BrandonDevMn/PeachyAcres and opens outside
  the game (in the installed iPhone app, iOS's Safari panel).

## Deleting everything

- **ACCOUNT-12** "Delete my character" opens a sheet: "Delete everything?" / "This erases your
  character, your farm and everything in your backpack. It cannot be undone." with "Delete
  everything" (red) and "Keep playing". Keep playing, tapping outside or Escape erases nothing.
- **ACCOUNT-13** "Delete everything" erases every row belonging to this farm, the farm itself, its
  sessions and its passkey record, in one write, and clears the cookie; the old session gets 401.
  Works for a farm that never finished setup. No other farm is touched (BE-11).
- **ACCOUNT-14** Afterwards: "Your farm is gone." / "To finish, remove the Peachy Acres passkey from
  your phone: Settings, Passwords, Peachy Acres." and "Start over", which goes to sign-in. A
  failed delete shows the offline screen and nothing is half-deleted.
  *Why the instructions:* the game can't remove the passkey from the phone; if the player keeps it,
  "Sign in" gets "That passkey didn't work."

## Inviting a friend

- **ACCOUNT-15** Profile ends with a full-width "Share Peachy Acres" button (the iOS share
  symbol), at least 44 points tall. It opens the phone's share sheet with the title "Peachy
  Acres", "Come farm with me in Peachy Acres! 🍑" and the site's own address.
- **ACCOUNT-16** Closing the share sheet does nothing; a real failure reads "Couldn't share" for 2
  seconds. With no share sheet, the button copies the invite and link and reads "Link copied" for
  2 seconds (or "Couldn't share" if copying fails). Tapping again while the sheet is open does
  nothing.
- **ACCOUNT-17** The invite is the same for everyone: no farm name, player id or referral code, and
  the server isn't told.

## Ideas / not now

- Sign out; a second passkey per farm; account recovery (ruled out: no personal data).
