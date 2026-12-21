import { describe, expect, it } from "vitest";
import wranglerConfig from "../wrangler.jsonc?raw";
import rootPackage from "../../package.json?raw";

// docs/tech/deploy.md: how the one Worker is set up.

describe("DEPLOY-1: one Worker serves the API and the built frontend", () => {
  it("routes /api/* to the Worker and serves frontend/dist as a single-page app", () => {
    const config = wranglerConfig.replace(/^\s*\/\/.*$/gm, "");
    expect(config).toContain('"name": "peachyacres"');
    expect(config).toContain('"directory": "../frontend/dist"');
    expect(config).toContain('"not_found_handling": "single-page-application"');
    expect(config).toMatch(/"run_worker_first":\s*\["\/api\/\*"\]/);
    expect(config).toMatch(/"binding": "DB",\s*"database_name": "peachy-acres"/);
  });
});

describe("DEPLOY-5: the deploy applies pending migrations, then deploys the Worker", () => {
  const script: string = JSON.parse(rootPackage).scripts["deploy:ci"];

  it("applies migrations to the live D1 named in wrangler.jsonc", () => {
    expect(script).toMatch(
      /^wrangler d1 migrations apply peachy-acres --remote --config backend\/wrangler\.jsonc && /,
    );
    expect(wranglerConfig).toContain('"database_name": "peachy-acres"');
    expect(wranglerConfig).toContain('"migrations_dir": "migrations"');
  });

  it("deploys only after the migrations succeed (joined by &&, migrations first)", () => {
    const steps = script.split(" && ");
    expect(steps).toEqual([
      "wrangler d1 migrations apply peachy-acres --remote --config backend/wrangler.jsonc",
      "wrangler deploy --config backend/wrangler.jsonc",
    ]);
  });
});
