# 002 Passkey sign-in

**Status:** Draft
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

## Rules

Draft. Only what is decided above is a rule. Everything else waits on the open questions.

1. **Order of screens.** Phone in a browser tab: install page (spec 001). Installed app, or a
   desktop, or localhost: the sign-in screen until the player is signed in, then the game.
2. **What the server stores per player:** a random player id, and for each passkey its credential
   id, public key, signature counter and creation time. The player types nothing.
3. **Passkey checks happen on the server.** The server makes each challenge, accepts it once,
   and rejects it after it expires. The browser never decides who is signed in.

## Data

Proposed, not final:

- `players`: `id` (random), `created_at`.
- `passkeys`: `credential_id`, `player_id`, `public_key`, `sign_count`, `created_at`.
- `sessions`: `id` (random, stored hashed), `player_id`, `created_at`, `expires_at`.
- Challenges: short-lived, single use (table or KV, to decide while building).

## API

Proposed, not final:

| Method | Path | Request | Response | Errors |
| ------ | ---- | ------- | -------- | ------ |
| POST | `/api/auth/register/options` | none | passkey creation options | |
| POST | `/api/auth/register/verify` | the new passkey | signed in (session cookie) | 400 bad or expired challenge |
| POST | `/api/auth/login/options` | none | passkey request options | |
| POST | `/api/auth/login/verify` | the passkey answer | signed in (session cookie) | 401 unknown passkey or bad signature |
| GET | `/api/auth/me` | session cookie | `{ signedIn, playerId }` | |

## UI

- Sign-in screen: title, the icon, a "Create my farm" button (new passkey) and a "Sign in"
  button (existing passkey). Exact wording to agree.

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

Written once the open questions are answered.

## Open questions

1. ~~Domain~~ Answered 2026-12-18: stay on `workers.dev` for good.
2. ~~Lost passkey~~ Answered 2026-12-18: no recovery.
3. ~~Name in the Passwords app~~ Answered 2026-12-18: a fixed label.
4. ~~How long a sign-in lasts~~ Answered 2026-12-18: until the player signs out.
5. ~~Sign out~~ Answered 2026-12-18: not yet; it comes with the first menu spec.
6. ~~More than one passkey per farm~~ Answered 2026-12-18: one for now.
7. **Desktop:** allowed to sign in (a computer can use the phone's passkey through a QR code),
   or phones only?
