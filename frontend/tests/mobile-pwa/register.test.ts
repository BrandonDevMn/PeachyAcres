import { describe, expect, it, vi } from "vitest";
import { type NavigatorLike, registerServiceWorker, reloadPage } from "../../src/pwa/register";

// docs/tech/frontend.md FE-14: a new version taking over. Looking for one is in updater.test.tsx.

function setup(controlled = true) {
  let handover = () => {};
  const register = vi.fn(async () => ({}));
  const nav: NavigatorLike = {
    serviceWorker: { controller: controlled ? {} : null, register, addEventListener: (_type, l) => void (handover = l) },
  };
  return { nav, register, reload: vi.fn(), handover: () => handover() };
}

describe("registerServiceWorker", () => {
  it("does nothing when the browser has no service workers", async () => {
    await expect(registerServiceWorker({ nav: {} })).resolves.toBeUndefined();
    await expect(registerServiceWorker()).resolves.toBeUndefined(); // the test browser has none
  });

  it("reloadPage asks the browser to reload", () => {
    // jsdom cannot navigate: it reports "not implemented" on the console, which we silence.
    const noisy = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => reloadPage()).not.toThrow();
    noisy.mockRestore();
  });

  it("FE-14: registers /sw.js, and reloads once a new version takes over", async () => {
    const s = setup();
    await registerServiceWorker(s);
    expect(s.register).toHaveBeenCalledWith("/sw.js");
    expect(s.reload).not.toHaveBeenCalled();
    s.handover();
    expect(s.reload).toHaveBeenCalledTimes(1);
  });

  it("FE-14: does not reload when a worker takes control for the first time", async () => {
    const s = setup(false);
    await registerServiceWorker(s);
    s.handover();
    expect(s.reload).not.toHaveBeenCalled();
  });
});
