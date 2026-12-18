// Bindings available to the Worker. Keep in sync with wrangler.jsonc.
declare namespace Cloudflare {
  interface Env {
    DB: D1Database;
    // Only present in tests: migrations read by vitest.config.ts.
    TEST_MIGRATIONS: import("cloudflare:test").D1Migration[];
  }
}
