// Bindings available to the Worker. Keep in sync with wrangler.jsonc.
declare namespace Cloudflare {
  interface Env {
    DB: D1Database;
    // "true" only under `wrangler dev` (see package.json): accept localhost passkeys.
    ALLOW_LOCALHOST?: string;
    // Only present in tests: migrations read by vitest.config.ts.
    TEST_MIGRATIONS: import("cloudflare:test").D1Migration[];
  }
}
