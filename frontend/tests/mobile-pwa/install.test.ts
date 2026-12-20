import { afterEach, describe, expect, it, vi } from "vitest";
import { isIos, isStandalone } from "../../src/pwa/install";

// docs/tech/frontend.md FE-3: the install gate's helpers (more in install-gate.test.tsx).

const IPHONE_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1";

afterEach(() => vi.restoreAllMocks());

describe("FE-3: isIos", () => {
  it("recognizes iPhone, iPad, and iPod", () => {
    expect(isIos(IPHONE_UA)).toBe(true);
    expect(isIos("Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X)")).toBe(true);
    expect(isIos("Mozilla/5.0 (iPod touch; CPU iPhone OS 17_0 like Mac OS X)")).toBe(true);
  });

  it("rejects Android and desktop browsers", () => {
    expect(isIos("Mozilla/5.0 (Linux; Android 15; Pixel 9) Chrome/130 Mobile Safari/537.36")).toBe(false);
    expect(isIos("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15")).toBe(false);
    expect(isIos("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130 Safari/537.36")).toBe(false);
  });
});

describe("FE-3: isStandalone", () => {
  it("is true when launched from the Home Screen (display-mode media query)", () => {
    vi.stubGlobal("matchMedia", vi.fn(() => ({ matches: true })));
    expect(isStandalone()).toBe(true);
    vi.unstubAllGlobals();
  });

  it("is true when Safari reports navigator.standalone", () => {
    vi.stubGlobal("matchMedia", vi.fn(() => ({ matches: false })));
    // jsdom has no navigator.standalone, which only Safari on iOS provides.
    Object.defineProperty(window.navigator, "standalone", { value: true, configurable: true });
    expect(isStandalone()).toBe(true);
    Reflect.deleteProperty(window.navigator, "standalone");
    vi.unstubAllGlobals();
  });

  it("is false in a normal browser tab", () => {
    vi.stubGlobal("matchMedia", vi.fn(() => ({ matches: false })));
    expect(isStandalone()).toBe(false);
    vi.unstubAllGlobals();
  });

  it("works when matchMedia does not exist", () => {
    vi.stubGlobal("matchMedia", undefined);
    expect(isStandalone()).toBe(false);
    vi.unstubAllGlobals();
  });
});
