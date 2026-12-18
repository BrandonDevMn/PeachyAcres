import { readFileSync } from "node:fs";
import path from "node:path";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import AppShell from "../../src/components/AppShell";

// Covers docs/specs/001-mobile-pwa.md, AC-11 (rule 4): the page itself never scrolls or
// bounces; only the content area scrolls. Whether iOS obeys is checked on the device (AC-9).
// Bug found on the device on 2026-12-18: the whole page rubber-banded when dragged.

const css = readFileSync(path.resolve(import.meta.dirname, "../../src/index.css"), "utf8")
  // Comments sit in front of selectors and would otherwise become part of them.
  .replace(/\/\*[\s\S]*?\*\//g, "");

/** Declarations that apply to a selector, merged across every rule that lists it. */
function declarationsFor(selector: string): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [, selectors, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const list = selectors!.split(",").map((s) => s.trim());
    if (!list.includes(selector)) continue;
    for (const decl of body!.split(";")) {
      const [name, ...value] = decl.split(":");
      if (name && value.length) result[name.trim()] = value.join(":").trim();
    }
  }
  return result;
}

describe("AC-11: the page is locked to the screen", () => {
  it("the root element does not scroll", () => {
    expect(declarationsFor("html").overflow).toBe("hidden");
  });

  it("the body is fixed to the screen, does not scroll, and does not bounce", () => {
    const body = declarationsFor("body");
    expect(body.position).toBe("fixed");
    expect(body.inset).toBe("0");
    expect(body.overflow).toBe("hidden");
    expect(body["overscroll-behavior"]).toBe("none");
  });

  it("the app root fills the locked page", () => {
    expect(declarationsFor("#root").height).toBe("100%");
  });
});

describe("AC-11: only the content area scrolls", () => {
  it("the shell fills the locked page instead of sizing itself to the browser's changing viewport", () => {
    const { container } = render(<AppShell>x</AppShell>);
    const shell = container.firstElementChild as HTMLElement;
    expect(shell.className).toContain("h-full");
    expect(shell.className).not.toContain("h-dvh");
  });

  it("the content area scrolls on its own and does not pass the drag on to the page", () => {
    render(<AppShell>x</AppShell>);
    const main = screen.getByRole("main");
    expect(main.className).toContain("overflow-y-auto");
    expect(main.className).toContain("overscroll-contain");
  });

  it("the top bar and bottom menu do not scroll with the content", () => {
    render(<AppShell>x</AppShell>);
    expect(screen.getByRole("main").className).toContain("flex-1");
    expect(screen.getByRole("banner").className).not.toContain("overflow-y-auto");
    expect(screen.getByRole("navigation").className).not.toContain("overflow-y-auto");
  });
});
