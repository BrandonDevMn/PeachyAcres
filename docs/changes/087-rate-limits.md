# 087 Rate limits by address, then by passkey

**Status:** Approved (the user, 2026-12-22)
**Touches:** `docs/tech/backend.md` (BE-15), `http/rate-limit.ts`, `auth/session.ts`. No migration.

- **BE-15** (changed) A request with no valid session counts against its IP address, all of them
  together, sign-in included: 20 a minute. A signed-in one counts against the passkey's account,
  shared by all its farmers: 120 a minute. Name suggestions and guild codes: also 30 per account.

Why: farmers of one passkey each had their own limit, and signed-out requests other than sign-in
had none. Opening the game and signing in uses about 4 requests. The user's numbers.
