import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// docs/tech/frontend.md FE-9: in the installed app the page behind the game is terracotta, so the
// strip iOS leaves under the web view matches the top. Only the device shows whether iOS obeys.

const css = readFileSync(path.resolve(import.meta.dirname, "../../src/index.css"), "utf8");

describe("FE-9: terracotta behind the game in the installed app", () => {
  it("colours html and body terracotta in standalone mode only", () => {
    const block = /@media \(display-mode: standalone\) \{([\s\S]*?)\n\}/.exec(css)?.[1] ?? "";
    expect(block).toMatch(/html,\s*body\s*\{[^}]*background:\s*var\(--color-peach-600\)/);
  });

  it("keeps cream as the normal background (browser tabs and desktops)", () => {
    expect(css).toMatch(/html \{[^}]*background: var\(--color-cream\)/);
    expect(css).toMatch(/body \{[^}]*background: var\(--color-cream\)/);
  });
});
