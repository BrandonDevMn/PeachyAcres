import { act, fireEvent, render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import path from "node:path";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { OUT_OF_ENERGY_EVENT } from "../src/energy";
import { POND } from "@shared/ponds";
import type { ActResult } from "../src/activities";
import { fishingAt } from "../src/activities";
import ActivityScreen from "../src/components/ActivityScreen";

// Covers docs/ux/action-screens.md ACT-15: Auto.

const stats = (energy: number) => ({ energy: { current: energy, max: 100 }, health: { current: 10, max: 10 } });

/** A pond whose go takes 8 energy; `answer` can change what a go comes to. */
function pond(energy: number, answer: (go: number, left: number) => ActResult = (_, left) => ({ kind: "done", finds: [], stats: stats(left) })) {
  let left = energy;
  let goes = 0;
  const cast = vi.fn(async () => answer(++goes, (left -= 8)));
  const onBattle = vi.fn();
  function Pond() {
    const [now, setNow] = useState(stats(energy));
    return <ActivityScreen activity={{ ...fishingAt(POND), act: cast }} stats={now} items={[{ itemId: "fishing-pole", quantity: 1 }]} onStats={setNow} onRefresh={() => {}} onOffline={() => {}} onGo={() => {}} onBattle={onBattle} />;
  }
  return { cast, onBattle, ...render(<Pond />) };
}
const auto = () => screen.getByRole("button", { name: "Auto" });
/** In steps, so the page redraws between goes as it does on the phone. */
const pass = async (ms: number) => {
  for (let t = 0; t < ms; t += 100) await act(() => vi.advanceTimersByTimeAsync(100));
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("fetch", vi.fn(async () => Response.json({ items: [{ itemId: "fishing-pole", quantity: 1 }] })));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("ACT-15: Auto", () => {
  it("goes again and again until the energy is gone, then turns off and says so", async () => {
    const { cast } = pond(30);
    const asked = vi.fn();
    window.addEventListener(OUT_OF_ENERGY_EVENT, asked, { once: true });
    expect(auto()).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByTestId("auto-arrows")).not.toHaveClass("auto-turn");
    fireEvent.click(auto());
    expect(auto()).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("auto-arrows")).toHaveClass("auto-turn");
    expect(screen.getByRole("button", { name: /Casting/ })).toBeDisabled();
    await pass(20_000);
    expect(cast).toHaveBeenCalledTimes(3);
    expect(auto()).toHaveAttribute("aria-pressed", "false");
    expect(asked).toHaveBeenCalledTimes(1); // DS-20
  });

  it("one more tap stops it: the go under way finishes and no other starts", async () => {
    const { cast } = pond(100);
    fireEvent.click(auto());
    await pass(500);
    expect(cast).toHaveBeenCalledTimes(1);
    fireEvent.click(auto());
    await pass(20_000);
    expect(cast).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: /Cast your line/ })).toBeEnabled();
  });

  it("a monster turns it off, even back at the pond", async () => {
    const battle = { id: "b" } as never;
    const { cast, onBattle } = pond(100, (go, left) => (go === 2 ? { kind: "battle", battle, stats: stats(left) } : { kind: "done", finds: [], stats: stats(left) }));
    fireEvent.click(auto());
    await pass(20_000);
    expect(cast).toHaveBeenCalledTimes(2);
    expect(onBattle).toHaveBeenCalledWith(battle);
    expect(auto()).toHaveAttribute("aria-pressed", "false");
  });

  it("a refusal turns it off and shows why", async () => {
    const { cast } = pond(100, () => ({ kind: "refused", message: "This pond is closed until Summer." }));
    fireEvent.click(auto());
    await pass(20_000);
    expect(cast).toHaveBeenCalledTimes(1);
    expect(screen.getByText("This pond is closed until Summer.")).toBeInTheDocument();
  });

  it("leaving the page stops it", async () => {
    const { cast, unmount } = pond(100);
    fireEvent.click(auto());
    await pass(500);
    unmount();
    await pass(20_000);
    expect(cast).toHaveBeenCalledTimes(1);
  });

  it("with Reduce Motion the arrows stay still, and a minute of goes stays under the request limit", async () => {
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: q.includes("reduce"), media: q, addEventListener() {}, removeEventListener() {} }));
    const { cast } = pond(5000);
    fireEvent.click(auto());
    await pass(60_000);
    expect(cast.mock.calls.length).toBeGreaterThan(20);
    expect(cast.mock.calls.length).toBeLessThan(60);
    const css = readFileSync(path.join(import.meta.dirname, "../src/index.css"), "utf8");
    expect(css.slice(css.indexOf("@media (prefers-reduced-motion: reduce)"))).toMatch(/\.auto-turn,[^}]*animation: none;/);
  });
});
