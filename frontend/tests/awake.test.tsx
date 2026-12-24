import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../src/App";
import { setAwake, startAwake, wantsAwake } from "../src/awake";
import SettingsScreen from "../src/components/SettingsScreen";

// Covers docs/ux/misc.md MISC-9 and MISC-10. MISC-11 is for the phone.

type Lock = { released: boolean; release: () => Promise<void> };
let locks: Lock[];
let refuse: boolean;
let request: ReturnType<typeof vi.fn>;
let stop: () => void = () => {};
const held = () => locks.filter((l) => !l.released).length;
const settled = () => new Promise((r) => setTimeout(r, 0));

function show(state: "visible" | "hidden") {
  Object.defineProperty(document, "visibilityState", { configurable: true, value: state });
  if (state === "hidden") for (const l of locks) l.released = true; // the phone lets go by itself
  document.dispatchEvent(new Event("visibilitychange"));
}

beforeEach(() => {
  window.localStorage.clear();
  locks = [];
  refuse = false;
  request = vi.fn(async () => {
    if (refuse) throw new DOMException("Permission was denied", "NotAllowedError");
    const lock: Lock = { released: false, release: async () => void (lock.released = true) };
    locks.push(lock);
    return lock;
  });
  Object.defineProperty(navigator, "wakeLock", { configurable: true, value: { request } });
});
afterEach(() => {
  stop();
  stop = () => {};
  Reflect.deleteProperty(navigator, "wakeLock");
  Reflect.deleteProperty(document, "visibilityState");
  vi.unstubAllGlobals();
});

describe("MISC-9: awake while the game is on the screen", () => {
  it("the app asks when it opens and lets go when it closes", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 500 })));
    const app = render(<App />);
    await waitFor(() => expect(held()).toBe(1));
    expect(request).toHaveBeenCalledWith("screen");
    app.unmount();
    expect(held()).toBe(0);
  });

  it("asks again when it's back on the screen, not while it's away, and holds only one", async () => {
    stop = startAwake();
    await settled();
    show("hidden");
    await settled();
    expect([held(), request.mock.calls.length]).toEqual([0, 1]);
    show("visible");
    await settled();
    document.body.click();
    await settled();
    expect([held(), request.mock.calls.length]).toEqual([1, 2]);
  });

  it("refused: nothing breaks, and the next tap asks again", async () => {
    refuse = true;
    stop = startAwake();
    await settled();
    expect(held()).toBe(0);
    refuse = false;
    document.body.click();
    await settled();
    expect(held()).toBe(1);
  });

  it("switched off while the phone is still answering: it lets go", async () => {
    stop = startAwake();
    setAwake(false);
    await settled();
    expect([locks.length, held()]).toEqual([1, 0]);
  });
});

describe("MISC-10, ACCOUNT-9: the switch in Settings", () => {
  const settings = () => render(<SettingsScreen names={{ farmer: "Wren", farm: "Wren Farm" }} onFarmers={() => {}} onDeleted={() => {}} onOffline={() => {}} />);

  it("on at first; off works at once and is remembered; on again holds the screen", async () => {
    stop = startAwake();
    await settled();
    const first = settings();
    const toggle = () => screen.getByRole("switch", { name: "Keep the screen awake" });
    expect(toggle()).toBeChecked();
    expect(toggle()).toHaveAccessibleDescription("While the game is open. Uses more battery.");
    await userEvent.click(toggle());
    expect(toggle()).not.toBeChecked();
    expect([held(), wantsAwake()]).toEqual([0, false]);
    show("visible");
    await settled();
    expect(held()).toBe(0);
    first.unmount();
    settings();
    expect(toggle()).not.toBeChecked();
    await userEvent.click(toggle());
    await waitFor(() => expect(held()).toBe(1));
  });

  it("a phone that doesn't know how says so", async () => {
    Reflect.deleteProperty(navigator, "wakeLock");
    stop = startAwake();
    await settled();
    settings();
    const toggle = screen.getByRole("switch", { name: "Keep the screen awake" });
    expect(toggle).toBeDisabled();
    expect(toggle).not.toBeChecked();
    expect(toggle).toHaveAccessibleDescription("This phone can't do this.");
  });
});
