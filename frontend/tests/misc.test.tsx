import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "../src/App";
import { DiceScreen, LIFE_KEY, LifeCounterScreen } from "../src/components/MiscScreens";
import { FARM_BANNERS } from "../src/icons";
import { readPhone, writePhone } from "../src/phoneStore";
import { randomBelow } from "../src/random";
import { openPlace } from "./helpers/nav";

// Covers docs/ux/misc.md: Dice and the Life Counter.

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));
beforeEach(() => window.localStorage.clear());

/** The phone's randomness gives these numbers in turn. */
function randoms(...values: number[]) {
  let i = 0;
  vi.spyOn(crypto, "getRandomValues").mockImplementation((box) => {
    (box as Uint32Array)[0] = values[i++ % values.length]!;
    return box;
  });
}
const life = () => screen.getByTestId("life").textContent;

describe("MISC-1: the tiles open their pages and nothing calls the server", () => {
  it("Dice and Life Counter, with their pictures and banners, no Back, no requests", async () => {
    const calls = vi.fn(async (url: string) => {
      if (url === "/api/v1/me") return Response.json({ signedIn: true });
      if (url === "/api/v1/me/character") return Response.json({ character: { userName: "Wren", iconId: "fox" } });
      if (url === "/api/v1/me/farm") return Response.json({ farm: { name: "Wren Farm", iconId: "cottage" } });
      if (url === "/api/v1/me/skills") return Response.json({ skills: [] });
      if (url === "/api/v1/health") return Response.json({ ok: true, db: true });
      throw new Error(`unexpected ${url}`);
    });
    vi.stubGlobal("fetch", calls);
    render(<App />);
    await screen.findByRole("heading", { name: "Todos" });
    await act(() => new Promise((r) => setTimeout(r, 50)));
    calls.mockClear();
    for (const [tile, icon, banner] of [["Dice", "dice", FARM_BANNERS.dice], ["Life Counter", "life-counter", FARM_BANNERS["life-counter"]]] as const) {
      await openPlace(tile);
      expect(within(screen.getByRole("banner")).getByRole("heading", { name: tile })).toBeInTheDocument();
      expect(within(screen.getByRole("banner")).queryByRole("button")).not.toBeInTheDocument();
      expect(screen.getByTestId("location-banner").querySelector("img")?.getAttribute("src")).toBe(banner);
      expect(within(screen.getByTestId("launcher")).getAllByRole("button", { name: tile, hidden: true }).at(-1)!.querySelector("img")?.getAttribute("src")).toBe(`/icons/menu-${icon}.png`);
    }
    await userEvent.click(screen.getByRole("button", { name: "Lose 1 life" }));
    await openPlace("Dice");
    await userEvent.click(screen.getByRole("button", { name: "Roll a d20" }));
    expect(calls).not.toHaveBeenCalled();
    await openPlace("Life Counter");
    expect(life()).toBe("19");
  });
});

describe("MISC-2: Dice", () => {
  it("all eight dice, in order; a tap rolls that one", async () => {
    randoms(19, 0, 19);
    render(<DiceScreen />);
    expect(screen.getByRole("status")).toHaveTextContent("Tap a die to roll it.");
    expect(within(screen.getByRole("list", { name: "Dice" })).getAllByRole("button").map((b) => b.textContent)).toEqual(["d2", "d4", "d6", "d8", "d10", "d12", "d20", "d100"]);
    await userEvent.click(screen.getByRole("button", { name: "Roll a d20" }));
    expect(screen.getByRole("status")).toHaveTextContent("You rolled a d2020");
    expect(screen.getByTestId("roll-value")).toHaveTextContent(/^20$/);
    await userEvent.click(screen.getByRole("button", { name: "Roll a d2" }));
    expect(screen.getByTestId("roll-value")).toHaveTextContent(/^1$/);
  });

  it("the same number twice still shows a new roll", async () => {
    randoms(3);
    render(<DiceScreen />);
    await userEvent.click(screen.getByRole("button", { name: "Roll a d6" }));
    const first = screen.getByTestId("roll");
    await userEvent.click(screen.getByRole("button", { name: "Roll a d6" }));
    expect(screen.getByTestId("roll-value")).toHaveTextContent(/^4$/);
    expect(screen.getByTestId("roll")).not.toBe(first);
  });

  it("every face can come up and nothing else; the uneven leftovers are drawn again", () => {
    for (const sides of [2, 4, 6, 8, 10, 12, 20, 100]) {
      const seen = new Set(Array.from({ length: sides * 40 }, () => randomBelow(sides)));
      expect(Math.min(...seen)).toBe(0);
      expect(Math.max(...seen)).toBe(sides - 1);
      expect(seen.size).toBe(sides);
    }
    randoms(2 ** 32 - 1, 5); // 2^32 - 1 is past the last whole hundred
    expect(randomBelow(100)).toBe(5);
  });
});

describe("MISC-3, MISC-4: the Life Counter", () => {
  it("starts at 20, goes up and down, and below 0", () => {
    render(<LifeCounterScreen />);
    expect(life()).toBe("20");
    fireEvent.click(screen.getByRole("button", { name: "Gain 1 life" }));
    expect(life()).toBe("21");
    for (let i = 0; i < 23; i++) fireEvent.click(screen.getByRole("button", { name: "Lose 1 life" }));
    expect(life()).toBe("−2");
  });

  it("is still there after the app closes; Reset asks first", async () => {
    writePhone(LIFE_KEY, 7);
    render(<LifeCounterScreen />);
    expect(life()).toBe("7");
    await userEvent.click(screen.getByRole("button", { name: "Reset" }));
    await userEvent.click(screen.getByRole("button", { name: "Keep playing" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(life()).toBe("7");
    await userEvent.click(screen.getByRole("button", { name: "Reset" }));
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Reset" }));
    await waitFor(() => expect(life()).toBe("20"));
    expect(readPhone(LIFE_KEY)).toBe(20);
    expect(screen.getByRole("button", { name: "Reset" })).toBeDisabled();
  });

  it("a phone that refuses storage keeps it until the app closes; a broken value starts over", () => {
    window.localStorage.setItem(LIFE_KEY, "{oops");
    const first = render(<LifeCounterScreen />);
    expect(life()).toBe("20");
    first.unmount();
    const no = () => {
      throw new Error("no storage");
    };
    vi.stubGlobal("localStorage", { getItem: no, setItem: no, removeItem: no });
    const second = render(<LifeCounterScreen />);
    fireEvent.click(screen.getByRole("button", { name: "Lose 1 life" }));
    second.unmount();
    render(<LifeCounterScreen />);
    expect(life()).toBe("19");
    writePhone(LIFE_KEY, null);
    expect(readPhone(LIFE_KEY)).toBeNull();
  });
});
