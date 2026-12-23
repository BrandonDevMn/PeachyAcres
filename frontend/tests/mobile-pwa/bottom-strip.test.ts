import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// docs/tech/frontend.md FE-9 and FE-21: in the installed app the page is as tall as the screen, so
// iOS gives the game all of it, and what's behind the game is terracotta. Only the device shows
// whether iOS obeys (FE-5).

const css = readFileSync(path.resolve(import.meta.dirname, "../../src/index.css"), "utf8");
const installed = /@media \(display-mode: standalone\), \(display-mode: fullscreen\) \{([\s\S]*?)\n\}/.exec(css)?.[1] ?? "";

describe("FE-21: the installed page is as tall as the screen", () => {
  it("makes html the short height plus the status bar, never more than the screen", () => {
    expect(installed).toMatch(/html\s*\{[^}]*min-height:\s*min\(100lvh, calc\(100% \+ env\(safe-area-inset-top\)\)\)/);
  });

  it("only in the installed app: browser tabs and desktops keep their own height", () => {
    expect(css.replace(installed, "")).not.toContain("min-height: min(100lvh");
  });
});

describe("FE-9: terracotta behind the game in the installed app", () => {
  it("colours html and body terracotta in the installed app only", () => {
    expect(installed).toMatch(/html,\s*body\s*\{[^}]*background:\s*var\(--color-peach-600\)/);
  });

  it("keeps cream as the normal background (browser tabs and desktops)", () => {
    expect(css).toMatch(/html \{[^}]*background: var\(--color-cream\)/);
    expect(css).toMatch(/body \{[^}]*background: var\(--color-cream\)/);
  });
});
