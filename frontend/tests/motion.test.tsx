import { readFileSync } from "node:fs";
import { join } from "node:path";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SettingsScreen from "../src/components/SettingsScreen";
import { calm, startMotion } from "../src/motion";
import { isOn, setOn } from "../src/switches";

// Covers docs/ux/misc.md MISC-29 and MISC-30, and DS-12.

let phone = false;
let listeners = new Set<(e: { matches: boolean }) => void>();
const phoneSays = (on: boolean) => {
  phone = on;
  act(() => listeners.forEach((tell) => tell({ matches: on })));
};
beforeEach(() => {
  window.localStorage.clear();
  phone = false;
  listeners = new Set();
  vi.stubGlobal("matchMedia", (q: string) => ({
    get matches() {
      return phone && q.includes("reduce");
    },
    addEventListener: (_: string, tell: (e: { matches: boolean }) => void) => listeners.add(tell),
    removeEventListener: (_: string, tell: (e: { matches: boolean }) => void) => listeners.delete(tell),
  }));
});
let stop = () => {};
afterEach(() => stop());

const settings = () => render(<SettingsScreen names={{ farmer: "Wren", farm: "Wren Farm" }} onFarmers={() => {}} onDeleted={() => {}} onOffline={() => {}} />);
const toggle = () => screen.getByRole("switch", { name: "Reduce motion" });
const still = () => document.documentElement.classList.contains("calm");

describe("MISC-29: the switch", () => {
  it("off at first, works at once, and is remembered", async () => {
    stop = startMotion();
    settings();
    expect(toggle()).not.toBeChecked();
    expect(toggle()).toHaveAccessibleDescription("Less movement: short fades instead of slides.");
    expect([calm(), still()]).toEqual([false, false]);
    await userEvent.click(toggle());
    expect(toggle()).toBeChecked();
    expect([calm(), still(), isOn("calm")]).toEqual([true, true, true]);
    await userEvent.click(toggle());
    expect([calm(), still(), isOn("calm")]).toEqual([false, false, false]);
  });

  it("the class is there before anything is drawn, and stopping leaves it alone", () => {
    setOn("calm", true);
    stop = startMotion();
    expect(still()).toBe(true);
    stop();
    setOn("calm", false);
    expect(still()).toBe(true);
    startMotion()();
    expect(still()).toBe(false);
  });
});

describe("MISC-30: the phone's own setting", () => {
  it.each([false, true])("on: the switch is on and can't be tapped; off again: back to what was chosen (%s)", async (chosen) => {
    setOn("calm", chosen);
    stop = startMotion();
    settings();
    phoneSays(true);
    expect(toggle()).toBeChecked();
    expect(toggle()).toBeDisabled();
    expect(toggle()).toHaveAccessibleDescription("Your phone has this on.");
    await userEvent.click(toggle());
    expect([calm(), still(), isOn("calm")]).toEqual([true, true, chosen]);
    phoneSays(false);
    expect(toggle()).toBeEnabled();
    expect(toggle().getAttribute("aria-checked")).toBe(String(chosen));
    expect([calm(), still()]).toEqual([chosen, chosen]);
  });

  it("works where the browser has no media queries", () => {
    vi.stubGlobal("matchMedia", undefined);
    stop = startMotion();
    expect(calm()).toBe(false);
  });
});

describe("DS-12: one answer for the whole game", () => {
  it("the styles follow the class, and nothing asks the phone by itself", () => {
    const css = readFileSync(join(__dirname, "../src/index.css"), "utf8");
    expect(css).toContain("html.calm {");
    expect(css).not.toContain("prefers-reduced-motion");
    for (const [path, code] of Object.entries(import.meta.glob("../src/**/*.{ts,tsx}", { query: "?raw", import: "default", eager: true }))) {
      if (!path.endsWith("/motion.ts")) expect(code, path).not.toContain("prefers-reduced-motion");
    }
    expect(readFileSync(join(__dirname, "../src/main.tsx"), "utf8")).toMatch(/startMotion\(\);[\s\S]*createRoot\(/);
  });
});
