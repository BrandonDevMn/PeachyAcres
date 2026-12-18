import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  dismissInstallHint,
  isInstallHintDismissed,
  isIos,
  isStandalone,
} from "../../src/pwa/install";

// Covers docs/specs/001-mobile-pwa.md, AC-7 (install hint) helpers.

const IPHONE_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1";

beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());

describe("isIos", () => {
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

describe("isStandalone", () => {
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

describe("install hint dismissal", () => {
  it("starts not dismissed", () => {
    expect(isInstallHintDismissed()).toBe(false);
  });

  it("remembers a dismissal", () => {
    dismissInstallHint();
    expect(isInstallHintDismissed()).toBe(true);
  });

  it("treats unavailable storage as not dismissed and does not throw", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(isInstallHintDismissed()).toBe(false);
    expect(() => dismissInstallHint()).not.toThrow();
  });
});
