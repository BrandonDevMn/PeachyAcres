import { describe, expect, it } from "vitest";
import wranglerConfig from "../wrangler.jsonc?raw";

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
