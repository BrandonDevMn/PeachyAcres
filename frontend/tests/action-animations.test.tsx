import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fishingAt, miningAt } from "../src/activities";
import ActivityScreen, { FRAME_MS, MOTION_MS } from "../src/components/ActivityScreen";
import { ALL_ICONS, PRELOAD_IMAGES } from "../src/icons";
import { POND } from "@shared/ponds";
import { TUNNEL } from "@shared/tunnels";

// Covers docs/ux/design-system.md. AC-4 (the importer) was checked by a
// round trip of today's art on 2026-12-18 (the user's call).

afterEach(() => vi.useRealTimers());

const stats = { energy: { current: 100, max: 100 }, health: { current: 10, max: 10 } };

function server(path: string, find: unknown) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      if (url === "/api/v1/me/inventory")
        return Response.json({ items: [{ itemId: "fishing-pole", quantity: 1 }, { itemId: "pickaxe", quantity: 1 }] });
      if (url === path) return Response.json({ roll: 80, d6: 2, catch: find, find, stats });
      throw new Error(`unexpected ${url}`);
    }),
  );
}

function reduceMotion(on: boolean) {
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: on && q.includes("reduce"), media: q, addEventListener() {}, removeEventListener() {} }));
}

describe("DS-9: the frames play in order, 250 ms each, then the result", () => {
  it.each([
    ["fishing", "/api/v1/me/fishing/casts", () => fishingAt(POND), "cast", /Cast your line/],
    ["mining", "/api/v1/me/mining/swings", () => miningAt(TUNNEL), "swing", /Swing your pickaxe/],
  ] as const)("%s", async (_name, path, activity, kind, button) => {
    reduceMotion(false);
    server(path, { itemId: "trout", quantity: 1 });
    vi.useFakeTimers({ shouldAdvanceTime: true });
    render(<ActivityScreen activity={activity()} stats={stats} onStats={() => {}} onRefresh={() => {}} onOffline={() => {}} />);
    await waitFor(() => expect(screen.getByRole("button", { name: button })).toBeEnabled());
    await userEvent.click(screen.getByRole("button", { name: button }));
    const seen: string[] = [];
    for (let i = 0; i < 4; i++) {
      seen.push(screen.getByTestId("swing").getAttribute("src")!);
      await act(async () => vi.advanceTimersByTime(FRAME_MS));
    }
    expect(seen).toEqual([1, 2, 3, 4].map((n) => `/icons/anim-${kind}-${n}.png`));
    expect(FRAME_MS * 4).toBe(MOTION_MS);
    await waitFor(() => expect(screen.getByTestId("swing")).toHaveAttribute("src", `/icons/anim-${kind}-1.png`)); // at rest again
    expect(screen.getByTestId("latest-find")).toHaveAttribute("data-found", "true");
    // The item icons are no longer the animation.
    expect(seen.some((src) => src.includes("item-"))).toBe(false);
  });
});

describe("DS-9, DS-12: Reduce Motion", () => {
  it("no frames play", async () => {
    reduceMotion(true);
    server("/api/v1/me/mining/swings", null);
    render(<ActivityScreen activity={miningAt(TUNNEL)} stats={stats} onStats={() => {}} onRefresh={() => {}} onOffline={() => {}} />);
    await waitFor(() => expect(screen.getByRole("button", { name: /Swing your pickaxe/ })).toBeEnabled());
    await userEvent.click(screen.getByRole("button", { name: /Swing your pickaxe/ }));
    await new Promise((r) => setTimeout(r, FRAME_MS + 20));
    expect(screen.getByTestId("swing")).toHaveAttribute("data-frame", "1");
    await waitFor(() => expect(screen.getByTestId("latest-find")).toHaveAttribute("data-found", "false"));
    expect(screen.queryByTestId("toast")).not.toBeInTheDocument();
  });
});

describe("DS-6, DS-9: the frames are icons, preloaded", () => {
  it("all eight", () => {
    const frames = ["cast", "swing"].flatMap((k) => [1, 2, 3, 4].map((n) => `anim-${k}-${n}`));
    expect(ALL_ICONS).toEqual(expect.arrayContaining(frames));
    expect(PRELOAD_IMAGES).toEqual(expect.arrayContaining(frames.map((f) => `/icons/${f}.png`)));
  });
});
