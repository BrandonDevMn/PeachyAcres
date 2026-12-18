// Build stamp, docs/specs/009-settings.md rules 6 and 7. Shared by the page and the server.
// This committed copy is the development default. Cloudflare's build overwrites it before
// building (scripts/write-build-info.mjs), so the page and the server carry the same stamp.

export interface BuildInfo {
  /** When the build ran (ISO 8601), or null for a development build. */
  time: string | null;
  /** Short commit code, or "dev". */
  commit: string;
}

export const BUILD_INFO: BuildInfo = { time: null, commit: "dev" };
