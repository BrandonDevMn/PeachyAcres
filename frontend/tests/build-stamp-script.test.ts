import { describe, expect, it } from "vitest";
import { fileFor, stampFor } from "../../scripts/write-build-info.mjs";

// Covers docs/specs/009-settings.md rule 7: the build stamp is written only on Cloudflare's build.

describe("write-build-info", () => {
  const now = new Date("2026-12-18T21:42:00.000Z");

  it("stamps Cloudflare builds with the time and the short commit", () => {
    expect(stampFor({ WORKERS_CI: "1", WORKERS_CI_COMMIT_SHA: "6ead015abcdef" }, now)).toEqual({
      time: "2026-12-18T21:42:00.000Z",
      commit: "6ead015",
    });
    expect(stampFor({ WORKERS_CI: "1" }, now)).toEqual({ time: "2026-12-18T21:42:00.000Z", commit: "unknown" });
  });

  it("leaves local builds alone", () => {
    expect(stampFor({}, now)).toBeNull();
    expect(stampFor({ CI: "true" }, now)).toBeNull();
  });

  it("writes a file with the same export as the committed one", () => {
    const file = fileFor({ time: "2026-12-18T21:42:00.000Z", commit: "6ead015" });
    expect(file).toContain("export interface BuildInfo");
    expect(file).toContain('export const BUILD_INFO: BuildInfo = {"time":"2026-12-18T21:42:00.000Z","commit":"6ead015"};');
  });
});
