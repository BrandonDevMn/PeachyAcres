import { balance } from "@shared/balance";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { existsSync, statSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import BonfireScreen from "../src/components/BonfireScreen";
import { BONFIRE_PICTURES, FARM_BANNERS, PRELOAD_IMAGES } from "../src/icons";
import { forgetKnown } from "../src/known";
import { PAGES } from "../src/menus";

// Covers docs/ux/bonfire.md, and docs/design/bonfire.md as the page shows it.

beforeEach(() => forgetKnown());
afterEach(() => vi.unstubAllGlobals());

function setup(built = true) {
  vi.stubGlobal("fetch", vi.fn(async () => Response.json({ built, cost: balance.bonfire.cost })));
  const onWalter = vi.fn();
  render(<BonfireScreen onOffline={vi.fn()} onWalter={onWalter} />);
  return { onWalter };
}
const fire = () => screen.findByRole("img", { name: "Your bonfire, burning at night" });
const flames = (el: HTMLElement) => within(el).getAllByTestId("flame").map((f) => f.getAttribute("src"));

describe("FIREUI-1: the page", () => {
  it("has its own name, tile picture and banner; with none built leads to Walter", async () => {
    expect(PAGES.bonfire).toEqual({ name: "Bonfire", iconSrc: "/icons/menu-bonfire.png" });
    expect(FARM_BANNERS.bonfire).toBe("/farm/bonfire-banner.webp");
    const { onWalter } = setup(false);
    expect(await screen.findByText("No bonfire yet.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Visit Walter" }));
    expect(onWalter).toHaveBeenCalled();
  });

  it("says so when the farm can't be reached", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new Error("down"))));
    const onOffline = vi.fn();
    render(<BonfireScreen onOffline={onOffline} onWalter={vi.fn()} />);
    expect(screen.getByRole("status")).toHaveTextContent("Lighting the fire…");
    await waitFor(() => expect(onOffline).toHaveBeenCalled());
  });
});

describe("FIREUI-2, FIREUI-3: the fire", () => {
  it("the user's clearing, with the four flames, the glow and the sparks on its logs, and nothing to tap but full screen", async () => {
    setup();
    const box = await fire();
    expect(box.querySelector("img")).toHaveAttribute("src", BONFIRE_PICTURES.scene);
    expect(flames(box).sort()).toEqual([1, 2, 3, 4].map((n) => `/bonfire/flame-${n}.webp`));
    // Each has its own turn.
    expect(new Set(within(box).getAllByTestId("flame").map((f) => f.style.animationDelay)).size).toBe(4);
    expect(box.querySelectorAll(".fire-spark")).toHaveLength(6);
    expect(within(box).getByTestId("glow")).toHaveClass("fire-glow");
    expect(screen.getAllByRole("button").map((b) => b.getAttribute("aria-label"))).toEqual(["Full screen"]);
  });

  it("every picture is served, small, and loaded up front", () => {
    for (const file of Object.values(BONFIRE_PICTURES)) {
      const on = path.join(import.meta.dirname, "../public", file);
      expect(existsSync(on), file).toBe(true);
      expect(statSync(on).size, file).toBeLessThan(200_000);
      expect(PRELOAD_IMAGES).toContain(file);
    }
  });
});

describe("FIREUI-4: full screen", () => {
  it("the taller clearing, with the one behind it resting; the close button and Escape go back", async () => {
    setup();
    const small = await fire();
    const open = () => userEvent.click(screen.getByRole("button", { name: "Full screen" }));
    await open();
    const full = screen.getByRole("dialog", { name: "Your bonfire, full screen" });
    expect(full.querySelector("img")).toHaveAttribute("src", BONFIRE_PICTURES.tall);
    expect(flames(full)).toHaveLength(4);
    expect(flames(small)).toHaveLength(1);
    await userEvent.click(within(full).getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("button", { name: "Full screen" })).toHaveFocus();
    await open();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

describe("FIREUI-5: Reduce Motion", () => {
  it("one flame, standing still, and no sparks", async () => {
    vi.stubGlobal("matchMedia", () => ({ matches: true, addEventListener: () => {}, removeEventListener: () => {} }));
    setup();
    const box = await fire();
    await act(async () => {});
    expect(flames(box)).toEqual([BONFIRE_PICTURES.flame1]);
    expect(box.querySelector(".fire-flame, .fire-sway, .fire-spark, .fire-glow")).toBeNull();
  });
});
