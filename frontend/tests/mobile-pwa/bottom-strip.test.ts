import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// Covers docs/specs/001-mobile-pwa.md, AC-17: in the installed app the page behind the game is
// peach, so the strip iOS leaves under the web view matches the top bar. Only the device shows
// whether iOS obeys.

const css = readFileSync(path.resolve(import.meta.dirname, "../../src/index.css"), "utf8");

describe("AC-17: peach behind the game in the installed app", () => {
  it("colours html and body peach in standalone mode only", () => {
    const block = /@media \(display-mode: standalone\) \{([\s\S]*?)\n\}/.exec(css)?.[1] ?? "";
    expect(block).toMatch(/html,\s*body\s*\{[^}]*background:\s*var\(--color-peach-600\)/);
  });

  it("keeps cream as the normal background (browser tabs and desktops)", () => {
    expect(css).toMatch(/html \{[^}]*background: var\(--color-cream\)/);
    expect(css).toMatch(/body \{[^}]*background: var\(--color-cream\)/);
  });
});
