import path from "node:path";
import { cloudflareTest, readD1Migrations } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

const migrations = await readD1Migrations(path.join(import.meta.dirname, "migrations"));

export default defineConfig({
  plugins: [
    cloudflareTest({
      wrangler: { configPath: "./wrangler.jsonc" },
      miniflare: {
        // Exposed to tests so tests/apply-migrations.ts can build the schema.
        bindings: { TEST_MIGRATIONS: migrations, ALLOW_LOCALHOST: "true" },
      },
    }),
  ],
  test: {
    include: ["tests/**/*.test.ts"],
    setupFiles: ["./tests/apply-migrations.ts"],
    coverage: {
      // The Workers runtime needs istanbul; v8 coverage is not available there.
      provider: "istanbul",
      include: ["src/**/*.ts"],
      reporter: ["text", "html"],
      // Never lower these or exclude files to make coverage pass. Write the test.
      thresholds: {
        statements: 90,
        branches: 90,
        functions: 90,
        lines: 90,
        "src/game/**": { statements: 100, branches: 100, functions: 100, lines: 100 },
      },
    },
  },
});
