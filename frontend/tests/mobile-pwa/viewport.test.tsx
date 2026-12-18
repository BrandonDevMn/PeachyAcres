import { act, render, renderHook, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import AppShell from "../../src/components/AppShell";
import { measureViewport, useViewportInfo } from "../../src/pwa/viewport";

// Covers docs/specs/001-mobile-pwa.md, AC-14 (the shell has no height of its own) and AC-15
// (temporary height readout). Whether iOS obeys is checked on the device (AC-9).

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

describe("measureViewport", () => {
  it("reads the window height, the screen height, and the bottom safe area", () => {
    setScreen(874, 956);
    vi.spyOn(window, "getComputedStyle").mockReturnValue({ paddingBottom: "34px" } as CSSStyleDeclaration);
    expect(measureViewport()).toEqual({ inner: 874, screen: 956, safeBottom: 34 });
  });

  it("treats a missing safe area as 0 and rounds the numbers", () => {
    setScreen(874.4, 955.6);
    expect(measureViewport()).toEqual({ inner: 874, screen: 956, safeBottom: 0 });
  });

  it("leaves nothing behind in the page", () => {
    setScreen(874, 956);
    const before = document.body.children.length;
    measureViewport();
    expect(document.body.children.length).toBe(before);
  });
});

describe("useViewportInfo", () => {
  it("updates on resize and rotation, and stops listening when unmounted", () => {
    setScreen(874, 956);
    const { result, unmount } = renderHook(() => useViewportInfo());
    expect(result.current.inner).toBe(874);

    setScreen(900, 956);
    act(() => {
      window.dispatchEvent(new Event("resize"));
    });
    expect(result.current.inner).toBe(900);

    setScreen(800, 956);
    act(() => {
      window.dispatchEvent(new Event("orientationchange"));
    });
    expect(result.current.inner).toBe(800);

    unmount();
    setScreen(500, 956);
    window.dispatchEvent(new Event("resize"));
    expect(result.current.inner).toBe(800);
  });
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

describe("AC-15: temporary height readout", () => {
  it("prints the window height, screen height, and bottom safe area in the top bar", () => {
    setScreen(874, 956);
    vi.spyOn(window, "getComputedStyle").mockReturnValue({ paddingBottom: "34px" } as CSSStyleDeclaration);
    render(<AppShell>x</AppShell>);
    expect(screen.getByRole("banner")).toContainElement(screen.getByText("h874 s956 b34"));
  });
});
