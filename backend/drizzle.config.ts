import { defineConfig } from "drizzle-kit";

// Generates SQL migrations into ./migrations from src/db/schema.ts.
// Apply them with: npm run db:migrate:local
export default defineConfig({
  dialect: "sqlite",
  schema: "./src/db/schema.ts",
  out: "./migrations",
});
