import { readFileSync } from "node:fs";
import { join } from "node:path";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SettingsScreen from "../src/components/SettingsScreen";
import { calm, startMotion } from "../src/motion";
import { isOn, setOn } from "../src/switches";

// Covers docs/ux/misc.md MISC-29, and DS-12.

// A phone that says yes to reduced motion when `phone` is on.
let phone = false;
beforeEach(() => {
  window.localStorage.clear();
  phone = false;
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: phone && q.includes("reduce"), addEventListener: () => {}, removeEventListener: () => {} }));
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

describe("MISC-29: the phone's own setting is ignored", () => {
  it.each([false, true])("the switch alone counts, and can always be tapped (%s)", async (chosen) => {
    phone = true;
    setOn("calm", chosen);
    stop = startMotion();
    settings();
    expect(toggle()).toBeEnabled();
    expect(toggle().getAttribute("aria-checked")).toBe(String(chosen));
    expect(toggle()).toHaveAccessibleDescription("Less movement: short fades instead of slides.");
    expect([calm(), still()]).toEqual([chosen, chosen]);
    await userEvent.click(toggle());
    expect([calm(), still(), isOn("calm")]).toEqual([!chosen, !chosen, !chosen]);
  });
});

describe("DS-12: one answer for the whole game", () => {
  it("the styles follow the class, and nothing asks the phone by itself", () => {
    const css = readFileSync(join(__dirname, "../src/index.css"), "utf8");
    expect(css).toContain("html.calm {");
    expect(css).not.toContain("prefers-reduced-motion");
    for (const [path, code] of Object.entries(import.meta.glob("../src/**/*.{ts,tsx}", { query: "?raw", import: "default", eager: true }))) {
      expect(code, path).not.toContain("prefers-reduced-motion");
    }
    expect(readFileSync(join(__dirname, "../src/main.tsx"), "utf8")).toMatch(/startMotion\(\);[\s\S]*createRoot\(/);
  });
});
