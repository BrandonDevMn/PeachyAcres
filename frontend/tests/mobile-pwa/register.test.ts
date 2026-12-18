import { describe, expect, it, vi } from "vitest";
import { registerServiceWorker, reloadPage, type NavigatorLike } from "../../src/pwa/register";

// Covers docs/specs/001-mobile-pwa.md, AC-10 (update prompt) and rule 8.

type Listener = () => void;

function fakeWorker(state = "installing") {
  const listeners: Record<string, Listener> = {};
  return {
    state,
    postMessage: vi.fn(),
    addEventListener: (type: string, l: Listener) => {
      listeners[type] = l;
    },
    fire(type: string) {
      listeners[type]?.();
    },
  };
}

function setup(opts: { controller?: boolean; waiting?: ReturnType<typeof fakeWorker> | null } = {}) {
  const regListeners: Record<string, Listener> = {};
  const registration = {
    waiting: opts.waiting ?? null,
    installing: null as ReturnType<typeof fakeWorker> | null,
    addEventListener: (type: string, l: Listener) => {
      regListeners[type] = l;
    },
  };
  const swListeners: Record<string, Listener> = {};
  const nav: NavigatorLike = {
    serviceWorker: {
      controller: opts.controller === false ? null : {},
      register: vi.fn(async () => registration),
      addEventListener: (type: string, l: Listener) => {
        swListeners[type] = l;
      },
    },
  };
  const onUpdate = vi.fn();
  const reload = vi.fn();
  return { nav, registration, regListeners, swListeners, onUpdate, reload };
}

describe("registerServiceWorker", () => {
  it("does nothing when the browser has no service workers", async () => {
    const onUpdate = vi.fn();
    await expect(registerServiceWorker({ onUpdate, nav: {}, reload: vi.fn() })).resolves.toBeUndefined();
    expect(onUpdate).not.toHaveBeenCalled();
  });

  it("uses the real browser navigator by default, which has no service worker in the test browser", async () => {
    const onUpdate = vi.fn();
    await expect(registerServiceWorker({ onUpdate })).resolves.toBeUndefined();
    expect(onUpdate).not.toHaveBeenCalled();
  });

  it("reloadPage asks the browser to reload", () => {
    // jsdom cannot navigate: it reports "not implemented" on the console, which we silence.
    const noisy = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => reloadPage()).not.toThrow();
    noisy.mockRestore();
  });

  it("registers /sw.js", async () => {
    const s = setup();
    await registerServiceWorker({ onUpdate: s.onUpdate, nav: s.nav, reload: s.reload });
    expect(s.nav.serviceWorker?.register).toHaveBeenCalledWith("/sw.js");
  });

  it("AC-10: offers an update when a new version is already waiting", async () => {
    const waiting = fakeWorker("installed");
    const s = setup({ waiting });
    await registerServiceWorker({ onUpdate: s.onUpdate, nav: s.nav, reload: s.reload });

    expect(s.onUpdate).toHaveBeenCalledTimes(1);
    s.onUpdate.mock.calls[0]![0]();
    expect(waiting.postMessage).toHaveBeenCalledWith({ type: "SKIP_WAITING" });
  });

  it("AC-10: offers an update when a new version finishes installing", async () => {
    const s = setup();
    await registerServiceWorker({ onUpdate: s.onUpdate, nav: s.nav, reload: s.reload });
    const incoming = fakeWorker("installing");
    s.registration.installing = incoming;

    s.regListeners.updatefound!();
    expect(s.onUpdate).not.toHaveBeenCalled();

    incoming.state = "installed";
    incoming.fire("statechange");
    expect(s.onUpdate).toHaveBeenCalledTimes(1);
    s.onUpdate.mock.calls[0]![0]();
    expect(incoming.postMessage).toHaveBeenCalledWith({ type: "SKIP_WAITING" });
  });

  it("does not offer an update for other state changes", async () => {
    const s = setup();
    await registerServiceWorker({ onUpdate: s.onUpdate, nav: s.nav, reload: s.reload });
    const incoming = fakeWorker("activating");
    s.registration.installing = incoming;
    s.regListeners.updatefound!();
    incoming.fire("statechange");
    expect(s.onUpdate).not.toHaveBeenCalled();
  });

  it("does not offer an update on the very first install", async () => {
    const s = setup({ controller: false });
    await registerServiceWorker({ onUpdate: s.onUpdate, nav: s.nav, reload: s.reload });
    const first = fakeWorker("installing");
    s.registration.installing = first;
    s.regListeners.updatefound!();
    first.state = "installed";
    first.fire("statechange");
    expect(s.onUpdate).not.toHaveBeenCalled();
  });

  it("does not offer an update for a waiting worker when nothing is controlled yet", async () => {
    const s = setup({ controller: false, waiting: fakeWorker("installed") });
    await registerServiceWorker({ onUpdate: s.onUpdate, nav: s.nav, reload: s.reload });
    expect(s.onUpdate).not.toHaveBeenCalled();
  });

  it("ignores an update event with no installing worker", async () => {
    const s = setup();
    await registerServiceWorker({ onUpdate: s.onUpdate, nav: s.nav, reload: s.reload });
    expect(() => s.regListeners.updatefound!()).not.toThrow();
    expect(s.onUpdate).not.toHaveBeenCalled();
  });

  it("AC-10: reloads once the new version takes over", async () => {
    const s = setup();
    await registerServiceWorker({ onUpdate: s.onUpdate, nav: s.nav, reload: s.reload });
    s.swListeners.controllerchange!();
    expect(s.reload).toHaveBeenCalledTimes(1);
  });

  it("does not reload when a worker takes control for the first time", async () => {
    const s = setup({ controller: false });
    await registerServiceWorker({ onUpdate: s.onUpdate, nav: s.nav, reload: s.reload });
    s.swListeners.controllerchange!();
    expect(s.reload).not.toHaveBeenCalled();
  });
});
