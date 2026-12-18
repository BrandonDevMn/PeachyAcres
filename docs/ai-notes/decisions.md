# Decisions

Newest first. Format: what we chose, why, and what we rejected.

## 2026-12-18: Stack

- **One Cloudflare Worker serves everything.** The Worker handles `/api/*` and serves the built
  frontend (`frontend/dist`) as static assets. Chosen over multiple services for lowest cost
  and one deploy. Config: `backend/wrangler.jsonc`.
- **Browser only, no iOS app.** Players can still "Add to Home Screen" as a PWA. Native
  and Capacitor were considered and dropped.
- **TypeScript everywhere.** Frontend: React + Vite + Tailwind. Backend: Hono. Database: D1
  with Drizzle. Chosen so Claude can see and test the whole game in one language.
- **Repo layout:** `docs/` (with `specs/` and `ai-notes/`), `frontend/`, `backend/`. Tests
  live in `frontend/tests` and `backend/tests`, mirroring `src`.
- **Time is computed, not ticked.** Store timestamps like `planted_at` and compute state on
  request. "Now" is always passed in so tests control time.
- **Server is authoritative.** The browser displays state and sends actions only.
- **Vitest 5 in both packages**, with `@cloudflare/vitest-plugin` for the backend so tests
  run in the Workers runtime against a real local D1.
