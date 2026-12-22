# Onboarding

Rule prefix: `ONBOARD` · Code: `frontend/src/components/SignInScreen.tsx`, `CharacterScreen.tsx`,
`FarmScreen.tsx`, `Wordmark.tsx` · Game rules: [design/account.md](../design/account.md),
[design/player.md](../design/player.md)

The first minute: the install page on a phone browser (FE-3), then the welcome, then two setup
steps, then the empty launcher (SHELL-15). Signed-out and setup screens have the plain bar and no footer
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
- **ONBOARD-4** Above each picker, the chosen picture shows large (128 points) with its name under
  it (the character's name, or the farm's name and its look, such as "Cottage"). The chosen tile
  gets a terracotta ring and a white check in a terracotta circle in its corner, and is
  `aria-pressed`.
- **ONBOARD-5** "Start farming" and "Move in" stick to the bottom of the screen on a cream band
  while the grid scrolls. After tapping, the button shows it's working and the screen stays until
  the next one is ready (DS-16).

## Ideas / not now

- One "Sign in" button that works out whether you have a farm: not possible without a prompt
  (browsers won't tell a site whether a passkey exists), so there are two buttons (2026-12-18).
