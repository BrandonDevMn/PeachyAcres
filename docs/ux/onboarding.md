# Onboarding

Rule prefix: `ONBOARD` · Code: `frontend/src/components/SignInScreen.tsx`, `CharacterScreen.tsx`,
`FarmScreen.tsx`, `Wordmark.tsx` · Game rules: [design/account.md](../design/account.md),
[design/player.md](../design/player.md)

The first minute: the install page on a phone browser (FE-3), then the welcome, then two setup
steps, then Todos (SHELL-15). Signed-out and setup screens have the plain bar and no footer
(SHELL-12).

## Welcome (signed out)

- **ONBOARD-1** Top to bottom: the wordmark ("Peachy Acres" in the rounded font with a thin
  terracotta swoop around the peach app icon, drawn with CSS), "Welcome to your new farm.", the
  "Create my farm" and "Sign in" buttons (each at least 44 × 44 points), and "No email or
  password. Your farm is saved with Face ID or your fingerprint, on this device."
- **ONBOARD-2** The welcome's top bar has no small "Peachy Acres" title, because the wordmark is
  right under it. The setup screens keep it.

## Setup steps

A new farmer on a passkey that has others starts here too, with a way back (ACCOUNT-21).

- **ONBOARD-3** The character screen says "Step 1 of 2" and the farm screen "Step 2 of 2" above
  their titles.
- **ONBOARD-4** The character step shows the name card, then the avatar in a card that stays in view, with its sections and what's in them (AVATAR-12). The
  farm step shows its card (PLAYER-16) with the picture large (128 points), its look under it ("Cottage"), and the name. Before a choice there's a dashed
  "Choose a picture" and "Choose a name". The chosen tile in the popup gets a terracotta ring and a white check in a terracotta circle in its corner, and is
  `aria-pressed`.
- **ONBOARD-5** "Start farming" and "Move in" stay in reach at the bottom of the screen, on a cream band.
  After tapping, the button shows it's working and the screen stays until the next one is ready (DS-16).

## Ideas / not now

- One "Sign in" button that works out whether you have a farm: not possible without a prompt
  (browsers won't tell a site whether a passkey exists), so there are two buttons (2026-12-18).
