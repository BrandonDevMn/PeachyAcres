import { readFileSync } from "node:fs";
import path from "node:path";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import AppShell from "../../src/components/AppShell";
import InstallGate from "../../src/components/InstallGate";

// docs/tech/frontend.md FE-7, FE-8, FE-11: the page itself never scrolls or bounces; only the
// content area scrolls. Whether iOS obeys is checked on the device (FE-5).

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

describe("FE-7: the page is locked to the screen", () => {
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

  it("nothing depends on a chain of percentage heights", () => {
    expect(declarationsFor("#root").height).toBeUndefined();
  });
});

describe("FE-7: only the content area scrolls", () => {
  it("FE-8: the shell is pinned to all four screen edges, with no percentage or viewport height", () => {
    const { container } = render(<AppShell>x</AppShell>);
    const shell = container.firstElementChild as HTMLElement;
    const classes = shell.className.split(/\s+/);
    expect(classes).toContain("fixed");
    expect(classes).toContain("inset-0");
    expect(classes).not.toContain("h-full");
    expect(classes).not.toContain("h-dvh");
    expect(classes).not.toContain("h-screen");
  });

  it("FE-8: the shell stays a phone-width column in the middle on wide screens", () => {
    const { container } = render(<AppShell>x</AppShell>);
    const classes = (container.firstElementChild as HTMLElement).className.split(/\s+/);
    expect(classes).toContain("mx-auto");
    expect(classes).toContain("max-w-[440px]");
  });

  it("FE-8: the install page is pinned to all four screen edges too", () => {
    const { container } = render(<InstallGate />);
    const classes = (container.firstElementChild as HTMLElement).className.split(/\s+/);
    expect(classes).toContain("fixed");
    expect(classes).toContain("inset-0");
    expect(classes).not.toContain("h-full");
  });

  it("the content area scrolls on its own and does not pass the drag on to the page", () => {
    render(<AppShell>x</AppShell>);
    const main = screen.getByRole("main");
    expect(main.className).toContain("overflow-y-auto");
    expect(main.className).toContain("overscroll-contain");
  });

  it("SHELL-2: a game page's title and location banner scroll with the content", () => {
    render(<AppShell menu={{ name: "Pond", bannerSrc: "/scenes/puddlewick-pond-1.png", player: {} }}>x</AppShell>);
    const main = screen.getByRole("main");
    const header = screen.getByRole("banner");
    expect(main).toContainElement(header);
    expect(header).toContainElement(screen.getByRole("heading", { name: "Pond" }));
    expect(header).toContainElement(screen.getByRole("img", { name: "Pond" }));
  });
});

describe("FE-11: no zoom on focus, no selecting game text", () => {
  it("game UI can't be selected; text fields can, at 16px so iOS doesn't zoom", () => {
    expect(declarationsFor("body")["user-select"]).toBe("none");
    expect(declarationsFor("input")["font-size"]).toBe("16px");
    expect(declarationsFor("input")["user-select"]).toBe("text");
  });
});
