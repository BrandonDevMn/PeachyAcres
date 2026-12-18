import { applyD1Migrations } from "cloudflare:test";
import { env } from "cloudflare:workers";

// Build the real schema in the local test D1 before each test file runs.
await applyD1Migrations(env.DB, env.TEST_MIGRATIONS);
