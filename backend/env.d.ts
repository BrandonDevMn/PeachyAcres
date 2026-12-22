// Bindings available to the Worker. Keep in sync with wrangler.jsonc.
declare namespace Cloudflare {
  interface Env {
    DB: D1Database;
    // Rate limits, docs/tech/backend.md BE-15 (see src/http/rate-limit.ts).
    SIGNED_OUT_LIMIT: RateLimit;
    PLAYER_LIMIT: RateLimit;
    NAMES_LIMIT: RateLimit;
    // "true" only under `wrangler dev` (see package.json): accept localhost passkeys.
    ALLOW_LOCALHOST?: string;
    // Only present in tests: migrations read by vitest.config.ts.
    TEST_MIGRATIONS: import("cloudflare:test").D1Migration[];
  }
}

// Vite's "?raw" imports (tests read wrangler.jsonc this way).
declare module "*?raw" {
  const text: string;
  export default text;
}
