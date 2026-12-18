import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import AppShell from "../../src/components/AppShell";

// Covers docs/specs/001-mobile-pwa.md, AC-14 (the shell has no height of its own) and AC-15
// (height readout, retired by spec 005). Whether iOS obeys is checked on the device (AC-9).

function setScreen(inner: number, screenHeight: number) {
  Object.defineProperty(window, "innerHeight", { value: inner, configurable: true });
  Object.defineProperty(window.screen, "height", { value: screenHeight, configurable: true });
}

/** Answers the media queries the shell asks: phone, and installed (standalone) or not. */
function stubDisplay(opts: { phone: boolean; standalone: boolean }) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query.includes("display-mode") ? opts.standalone : opts.phone,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
}

function shellOf(container: HTMLElement) {
  return container.firstElementChild as HTMLElement;
}

afterEach(() => {
  Reflect.deleteProperty(window, "innerHeight");
  Reflect.deleteProperty(window.screen, "height");
  vi.restoreAllMocks();
});

describe("AC-14: the shell is never given its own height", () => {
  const cases = [
    { name: "an installed phone where iOS reports a short window", inner: 894, screenHeight: 956, phone: true, standalone: true },
    { name: "an installed phone where the window is the larger height", inner: 1000, screenHeight: 956, phone: true, standalone: true },
    { name: "a Safari tab", inner: 874, screenHeight: 956, phone: true, standalone: false },
    { name: "a desktop", inner: 874, screenHeight: 956, phone: false, standalone: true },
  ];

  for (const c of cases) {
    it(`stays pinned to the web view edges on ${c.name}`, () => {
      setScreen(c.inner, c.screenHeight);
      stubDisplay({ phone: c.phone, standalone: c.standalone });
      const { container } = render(<AppShell>x</AppShell>);
      expect(shellOf(container).style.height).toBe("");
      expect(shellOf(container)).toHaveClass("fixed", "inset-0");
    });
  }

  it("still has no height of its own after a resize on an installed phone", () => {
    setScreen(894, 956);
    stubDisplay({ phone: true, standalone: true });
    const { container } = render(<AppShell>x</AppShell>);
    setScreen(1100, 956);
    act(() => {
      window.dispatchEvent(new Event("resize"));
    });
    expect(shellOf(container).style.height).toBe("");
  });
});

describe("AC-15 (retired by spec 005): no height readout", () => {
  it("the top bar no longer prints the window and screen heights", () => {
    setScreen(874, 956);
    render(<AppShell>x</AppShell>);
    expect(screen.getByRole("banner").textContent).not.toMatch(/h\d+ s\d+ b\d+/);
  });
});
