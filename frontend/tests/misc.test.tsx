import { existsSync } from "node:fs";
import { join } from "node:path";
import { balance } from "@shared/balance";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../src/App";
import { tableKey } from "../src/components/LifeTable";
import { DiceScreen, LIFE_KEY, LifeCounterScreen, ROLL_MS } from "../src/components/MiscScreens";
import { FARM_BANNERS, PARCHMENT_PICTURE, PRELOAD_IMAGES, diePicture } from "../src/icons";
import { readPhone, writePhone } from "../src/phoneStore";
import { randomBelow } from "../src/random";
import { playSound } from "../src/sound";
import { handleRequest } from "../src/sw/logic";
import { makeCaches } from "./helpers/fakeCaches";
import { openPlace } from "./helpers/nav";
import { setOn } from "../src/switches";

// Covers docs/ux/misc.md: Dice and the Life Counter.

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));
vi.mock("../src/sound", async (real) => ({ ...(await real<typeof import("../src/sound")>()), playSound: vi.fn(async () => {}) }));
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
      expect(within(screen.getByRole("banner")).queryByRole("button", { name: /^Back/ })).not.toBeInTheDocument();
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
  const die = (sides: number) => screen.getByRole("button", { name: `Roll a d${sides}` });
  /** Rolls it and waits until it has landed. */
  const roll = (sides: number) => {
    fireEvent.click(die(sides));
    act(() => void vi.advanceTimersByTime(ROLL_MS));
  };
  const value = () => screen.queryByTestId("roll-value")?.textContent;
  beforeEach(() => {
    vi.useFakeTimers();
    vi.mocked(playSound).mockClear();
  });
  afterEach(() => void vi.useRealTimers());

  it("MISC-31: a d2 lands on Heads (1) or Tails (2), and stays a number in the last rolls", () => {
    randoms(0, 1, 0);
    render(<DiceScreen />);
    roll(2);
    expect(value()).toBe("Heads (1)");
    roll(2);
    expect(value()).toBe("Tails (2)");
    roll(6);
    expect(value()).toBe("1");
    expect(within(screen.getByRole("list", { name: "Last rolls" })).getAllByRole("listitem").map((r) => r.textContent)).toEqual(["d6: 1", "d2: 2", "d2: 1"]);
  });

  it("all eight dice, in order, each with its picture; a tap rolls that one, and it's outlined", () => {
    randoms(19, 0);
    render(<DiceScreen />);
    expect(screen.getByRole("status")).toHaveTextContent("Tap a die to roll it.");
    const buttons = within(screen.getByRole("list", { name: "Dice" })).getAllByRole("button");
    expect(buttons.map((b) => b.textContent)).toEqual(["d2", "d4", "d6", "d8", "d10", "d12", "d20", "d100"]);
    expect(buttons.map((b) => b.querySelector("img")!.getAttribute("src"))).toEqual(balance.misc.dice.map(diePicture));
    roll(20);
    expect(screen.getByRole("status")).toHaveTextContent("You rolled a d20!");
    expect(value()).toBe("20");
    expect(screen.getByTestId("die")).toHaveAttribute("src", diePicture(20));
    expect(buttons.filter((b) => b.className.includes("ring-peach-600"))).toEqual([die(20)]);
    roll(2);
    expect(value()).toBe("Heads (1)");
    expect(buttons.filter((b) => b.className.includes("ring-peach-600"))).toEqual([die(2)]);
  });

  it("the same number can come twice, and still shows a new roll", () => {
    randoms(3);
    render(<DiceScreen />);
    roll(6);
    const first = screen.getByTestId("die");
    roll(6);
    expect(value()).toBe("4");
    expect(screen.getByTestId("die")).not.toBe(first);
  });

  it("MISC-19: it tumbles first, saying nothing, and other taps wait until it lands", () => {
    randoms(4, 0);
    render(<DiceScreen />);
    fireEvent.click(die(6));
    expect(screen.getByTestId("die")).toHaveClass("die-tumble");
    expect(screen.getByRole("status")).toHaveTextContent(/^$/);
    act(() => void vi.advanceTimersByTime(ROLL_MS - 1));
    fireEvent.click(die(20));
    expect(die(20)).toHaveAttribute("aria-disabled", "true");
    expect(value()).toBeUndefined();
    act(() => void vi.advanceTimersByTime(1));
    expect(screen.getByRole("status")).toHaveTextContent("You rolled a d6!");
    expect(value()).toBe("5");
    expect(die(20)).toHaveAttribute("aria-disabled", "false");
    expect(crypto.getRandomValues).toHaveBeenCalledOnce();
  });

  it("MISC-19: with Reduce Motion the number shows at once", () => {
    setOn("calm", true);
    randoms(4);
    render(<DiceScreen />);
    fireEvent.click(die(6));
    expect(value()).toBe("5");
    expect(screen.getByTestId("die")).not.toHaveClass("die-tumble");
  });

  it("MISC-20: the last five rolls, newest first, gone after leaving", () => {
    randoms(0, 1, 2, 3, 4, 5);
    const page = render(<DiceScreen />);
    expect(screen.queryByRole("list", { name: "Last rolls" })).not.toBeInTheDocument();
    for (const sides of [6, 6, 20, 6, 100, 6]) roll(sides);
    const rows = within(screen.getByRole("list", { name: "Last rolls" })).getAllByRole("listitem");
    expect(rows.map((r) => r.textContent)).toEqual(["d6: 6", "d100: 5", "d6: 4", "d20: 3", "d6: 2"]);
    expect(rows).toHaveLength(balance.misc.rollsShown);
    page.unmount();
    render(<DiceScreen />);
    expect(screen.queryByRole("list", { name: "Last rolls" })).not.toBeInTheDocument();
  });

  it("MISC-13: one sound a roll, none for a tap that has to wait", () => {
    randoms(1);
    render(<DiceScreen />);
    fireEvent.click(die(8));
    fireEvent.click(die(8));
    expect(vi.mocked(playSound).mock.calls).toEqual([["dice"]]);
  });

  it("MISC-21: every die and the parchment has its picture, loaded with the rest and kept on the phone", async () => {
    const pictures = [PARCHMENT_PICTURE, ...balance.misc.dice.map(diePicture)];
    for (const file of pictures) expect(existsSync(join(__dirname, "../public", file))).toBe(true);
    expect(PRELOAD_IMAGES).toEqual(expect.arrayContaining(pictures));
    const caches = makeCaches();
    const fetch = vi.fn(async () => new Response("x", { headers: { "Content-Type": "image/webp" } }));
    for (let i = 0; i < 2; i++) await handleRequest(new Request("https://peachy.test/dice/d6.webp"), { caches, fetch });
    expect(fetch).toHaveBeenCalledOnce();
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

describe("the Life Counter's steps and tables", () => {
  const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
  const table = () => screen.queryByRole("dialog", { name: /Life Counter/ });
  const totals = () => within(table()!).getAllByRole("status").map((p) => p.textContent);
  const start = async (players: 2 | 4) => {
    press(`${players} players`);
    press("Start");
    await waitFor(() => expect(table()).toBeInTheDocument());
  };
  const chosen = () => within(screen.getByRole("group", { name: "Starting life" })).getAllByRole("button", { pressed: true }).map((b) => b.textContent);

  it("MISC-3: a button for each big step, below 0 too", () => {
    render(<LifeCounterScreen />);
    press("Gain 20 life");
    press("Gain 10 life");
    expect(life()).toBe("50");
    press("Lose 20 life");
    press("Lose 20 life");
    press("Lose 20 life");
    press("Lose 10 life");
    expect(life()).toBe("−20");
    expect(["Lose 20 life", "Lose 10 life", "Gain 10 life", "Gain 20 life"].map((name) => screen.getByRole("button", { name }).textContent)).toEqual(["−20", "−10", "+10", "+20"]);
  });

  it.each([[2, "20"], [4, "40"]] as const)("MISC-23, MISC-24: %i players start at %s unless they pick another; Cancel opens nothing", async (players, usual) => {
    render(<LifeCounterScreen />);
    expect(table()).not.toBeInTheDocument();
    press(`${players} players`);
    expect(chosen()).toEqual([usual]);
    expect(within(screen.getByRole("group", { name: "Starting life" })).getAllByRole("button").map((b) => b.textContent)).toEqual(["10", "20", "30", "40"]);
    press("30");
    press("Cancel");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await start(players);
    expect(totals()).toEqual(Array(players).fill(usual));
    press("Exit");
    // Nobody's total changed, so it asks again.
    press(`${players} players`);
    press("10");
    press("Start");
    await waitFor(() => expect(table()).toBeInTheDocument());
    expect(totals()).toEqual(Array(players).fill("10"));
  });

  it("MISC-25: each panel faces its player", async () => {
    render(<LifeCounterScreen />);
    const turns = () => screen.getAllByTestId("facing").map((p) => /rotate\((-?\d+)deg\)/.exec(p.style.transform)![1]);
    await start(2);
    expect(turns()).toEqual(["180", "0"]);
    press("Exit");
    await start(4);
    expect(turns()).toEqual(["90", "-90", "90", "-90"]);
  });

  it("MISC-32: every total has a line under it, turned with its panel, and VoiceOver reads only the number", async () => {
    render(<LifeCounterScreen />);
    await start(4);
    for (const panel of screen.getAllByTestId("facing")) {
      const line = within(panel).getByTestId("underline");
      expect(line).toHaveAttribute("aria-hidden", "true");
      expect(line).toHaveClass("top-full");
      expect(within(panel).getByRole("status")).toContainElement(line);
    }
    expect(screen.getAllByTestId("underline")).toHaveLength(4);
  });

  it("MISC-26: a tap counts once, as the finger lands, for that player only; two at once both count", async () => {
    render(<LifeCounterScreen />);
    await start(2);
    const lose = screen.getByRole("button", { name: "Player 1: lose 1 life" });
    const gain = screen.getByRole("button", { name: "Player 2: gain 1 life" });
    act(() => {
      fireEvent.pointerDown(lose, { button: 0 });
      fireEvent.pointerDown(gain, { button: 0 });
    });
    expect(totals()).toEqual(["19", "21"]);
    await userEvent.click(lose);
    expect(totals()).toEqual(["18", "21"]);
    fireEvent.click(gain); // a keyboard or VoiceOver
    expect(totals()).toEqual(["18", "22"]);
    fireEvent.pointerDown(gain, { button: 2 });
    expect(totals()).toEqual(["18", "22"]);
  });

  it("MISC-4, MISC-24, MISC-27: Exit keeps each table's totals, apart from the others", async () => {
    const page = render(<LifeCounterScreen />);
    await start(2);
    press("Player 1: lose 1 life");
    press("Exit");
    expect(table()).not.toBeInTheDocument();
    expect(life()).toBe("20");
    await start(4);
    expect(totals()).toEqual(["40", "40", "40", "40"]);
    page.unmount();
    render(<LifeCounterScreen />);
    expect(table()).not.toBeInTheDocument();
    press("2 players");
    expect(totals()).toEqual(["19", "20"]);
  });

  it("MISC-27: Reset asks, with this game's start chosen; Escape closes the question first, then the table", async () => {
    writePhone(tableKey(2), { start: 30, lives: [3, 12] });
    render(<LifeCounterScreen />);
    press("2 players");
    press("Reset the table");
    expect(chosen()).toEqual(["30"]);
    fireEvent.keyDown(window, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("group", { name: "Starting life" })).not.toBeInTheDocument());
    expect(totals()).toEqual(["3", "12"]);
    press("Reset the table");
    press("Reset everyone");
    await waitFor(() => expect(totals()).toEqual(["30", "30"]));
    fireEvent.keyDown(window, { key: "Escape" });
    expect(table()).not.toBeInTheDocument();
  });

  it("MISC-24: a broken table starts over", () => {
    writePhone(tableKey(4), { start: 40, lives: [1, 2] });
    render(<LifeCounterScreen />);
    press("4 players");
    expect(table()).not.toBeInTheDocument();
    expect(chosen()).toEqual(["40"]);
  });
});
