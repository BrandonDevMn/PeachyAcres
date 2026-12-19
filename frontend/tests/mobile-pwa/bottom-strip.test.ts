import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// Covers docs/specs/001-mobile-pwa.md, AC-17: in the installed app the page behind the game is
// coloured, so the strip iOS leaves under the web view matches the game's edge. Spec 031 rule 4
// changed it from peach to the tab bar's colour. Only the device shows whether iOS obeys.

const css = readFileSync(path.resolve(import.meta.dirname, "../../src/index.css"), "utf8");

describe("AC-17: the tab bar's colour behind the game in the installed app", () => {
  it("colours html and body like the tab bar in standalone mode only", () => {
    const block = /@media \(display-mode: standalone\) \{([\s\S]*?)\n\}/.exec(css)?.[1] ?? "";
    expect(block).toMatch(/html,\s*body\s*\{[^}]*background:\s*var\(--color-card\)/);
  });

  it("keeps cream as the normal background (browser tabs and desktops)", () => {
    expect(css).toMatch(/html \{[^}]*background: var\(--color-cream\)/);
    expect(css).toMatch(/body \{[^}]*background: var\(--color-cream\)/);
  });
});
