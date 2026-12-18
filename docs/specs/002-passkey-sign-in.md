# 002 Passkey sign-in

**Status:** Built (2026-12-18, v0.06; AC-11 on-device check pending)
**Last updated:** 2026-12-18

## Goal

Players sign in with a passkey (Face ID, Touch ID, fingerprint or the device code), so the game
knows whose farm is whose. Peachy Acres stores no personally identifiable information, no
passwords and no payment cards. More sign-in features come in later specs.

## Decided with the user (2026-12-18)

- Passkeys only. No guest accounts, email, passwords, or Apple/Google sign-in.
- Flow: the install gate from spec 001 first (phones must install the app), then sign in with a
  passkey, then the game.
- No personally identifiable information, passwords or cards are stored.
- **Domain:** the game stays on `peachyacres.2cgyzybd7r.workers.dev` for good. Passkeys are
  tied to it, so this address can never change once players sign up.
- **No recovery.** A player who loses every device with their passkey loses the farm. There is
  no email, recovery code or support reset.
- **Passkey name:** every passkey gets the same fixed label, "Peachy Acres farmer" (wording can
  still change). The player types nothing.
- **Stay signed in until sign-out.** A sign-in lasts 365 days and is renewed to 365 days on every
  visit, so an active player is never asked again (exact number to confirm at approval).
- **No sign out yet.** It comes with the first menu spec. Until then, deleting the app is the only
  way to sign out on a phone.
- **One passkey per farm** for now. Devices that sync it (Apple to Apple, Google to Google)
  still work. Adding a second passkey comes in a later spec.
- **Desktop allowed.** Computers get the same sign-in screen (a passkey on the computer, or the
  phone through a QR code).

## Rules

1. **Order of screens.** Phone in a browser tab: install page (spec 001). Installed app, desktop,
   or localhost: the sign-in screen until the player is signed in, then the game.
2. **Create my farm** makes a new farm and a new passkey for it, labelled "Peachy Acres farmer",
   then signs the player in. **Sign in** asks the device for an existing Peachy Acres passkey and
   signs in to its farm.
3. **What the server stores:** per farm a random farm id and creation time; per passkey its
   credential id, public key, signature counter and creation time; per session only a hash of
   the session token. No names, emails, phone numbers, passwords or cards.
4. **Checks happen on the server.** The server makes each challenge, accepts it only once, and
   rejects it after 5 minutes. The browser never decides who is signed in. The passkey must
   belong to this site (`peachyacres.2cgyzybd7r.workers.dev`, or `localhost` in development).
5. **Session.** A random token in a cookie (`HttpOnly`, `Secure`, `SameSite=Lax`). It lasts 365
   days and is pushed back to 365 days on every visit. Every game request needs it; without a
   valid one the API answers 401 and the app shows the sign-in screen.
6. **While a sign-in is running** both buttons are disabled, so one tap makes one farm.
7. **Failures** keep the player on the sign-in screen with a short message: cancelled ("Sign-in
   was cancelled."), no passkey found or rejected ("That passkey didn't work. Try again or create
   a farm."), device without passkeys ("This device can't use passkeys."), network down (the
   offline screen from spec 001).

## Data

New migration `0002_passkey_auth.sql`:

- `farms`: `id` (random), `created_at`. (Named `farms`, not `players`: the placeholder
  `players` table from migration 0001 has a required `name` column. Leaving it alone until the
  user decides what to do with the placeholder schema.)
- `passkeys`: `credential_id`, `farm_id`, `public_key`, `sign_count`, `created_at`.
- `sessions`: `token_hash` (SHA-256 of the random token), `farm_id`, `created_at`, `expires_at`.
- `auth_challenges`: `challenge`, `kind` (register or login), `farm_id` (the new farm's id, for
  register only), `expires_at`. Deleted when used.

## API

| Method | Path | Request | Response | Errors |
| ------ | ---- | ------- | -------- | ------ |
| POST | `/api/auth/register/options` | none | passkey creation options | |
| POST | `/api/auth/register/verify` | the new passkey | signed in (session cookie) | 400 bad or expired challenge |
| POST | `/api/auth/login/options` | none | passkey request options | |
| POST | `/api/auth/login/verify` | the passkey answer | signed in (session cookie) | 401 unknown passkey or bad signature |
| GET | `/api/auth/me` | session cookie | `{ signedIn: true }` or 401 | 401 not signed in |

## UI

- Sign-in screen: the app icon, "Peachy Acres", a "Create my farm" button and a "Sign in"
  button (both at least 44 x 44 points), and a line under them: "No email or password. Your
  farm is saved with Face ID or your fingerprint, on this device."
- Signed in: the current game screen ("The farm is open!").

## Edge cases

- **Passkeys belong to the domain.** A passkey made on `peachyacres.2cgyzybd7r.workers.dev`
  will not work on any other domain. Moving to a custom domain later would lock every player
  out. Decided: the game stays on `workers.dev` for good.
- The player cancels the Face ID prompt, or the device has no passkey support.
- The player deletes the app: the session cookie is gone, the passkey is not; they sign in again.
- A new phone: Apple and Google sync passkeys within their own devices. iPhone to Android does not
  sync.
- The player taps "Create my farm" twice and ends up with two farms.
- Installed iPhone apps keep storage separate from Safari, so signing in in Safari does not sign
  in the app.
- Cloudflare request logs can hold IP addresses; keep logs off or minimal.

## Acceptance criteria

- [x] AC-1: An installed app, desktop or localhost that is not signed in shows the sign-in
      screen; a phone browser tab still shows the install page and makes no auth requests.
- [x] AC-2: "Create my farm" creates a farm and a passkey labelled "Peachy Acres farmer", signs
      in and shows the game.
- [x] AC-3: "Sign in" with a known passkey signs in to that farm and shows the game.
- [x] AC-4: The server rejects an unknown passkey, a bad signature, a passkey for another site,
      a reused challenge and a challenge older than 5 minutes.
- [x] AC-5: The database holds no personal data: only the fields listed under Data.
- [x] AC-6: The session token is stored only as a hash; the cookie is `HttpOnly`, `Secure`,
      `SameSite=Lax`, lasts 365 days and is renewed on every visit.
- [x] AC-7: A game request without a valid session gets 401 and the app shows the sign-in screen.
- [x] AC-8: Both buttons are disabled while a sign-in runs; one tap makes at most one farm.
- [x] AC-9: Cancel, failed passkey and no passkey support each show their message and stay on
      the sign-in screen.
- [x] AC-10: Reopening the app while signed in goes straight to the game with no Face ID prompt.
- [ ] AC-11: On-device check (user): create a farm on the iPhone app, close it, reopen it (no
      prompt), delete and reinstall it, then "Sign in" with Face ID gets the same farm.

Tests: `backend/tests/auth/passkey-sign-in.test.ts` (server checks, with a software passkey that
signs like a phone) and `frontend/tests/passkey-sign-in.test.tsx` (screens and flow). Local
development accepts `localhost` passkeys only because `npm run dev` starts wrangler with
`ALLOW_LOCALHOST=true`; the live Worker never has it.

## Open questions

1. ~~Domain~~ Answered 2026-12-18: stay on `workers.dev` for good.
2. ~~Lost passkey~~ Answered 2026-12-18: no recovery.
3. ~~Name in the Passwords app~~ Answered 2026-12-18: a fixed label.
4. ~~How long a sign-in lasts~~ Answered 2026-12-18: until the player signs out.
5. ~~Sign out~~ Answered 2026-12-18: not yet; it comes with the first menu spec.
6. ~~More than one passkey per farm~~ Answered 2026-12-18: one for now.
7. ~~Desktop~~ Answered 2026-12-18: allowed.
8. **To confirm at approval:** the label "Peachy Acres farmer", the 365-day session, the 5-minute
   challenge, the button and message wording above.
