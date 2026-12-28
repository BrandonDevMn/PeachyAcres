import { act, fireEvent, render, screen } from "@testing-library/react";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { balance } from "@shared/balance";
import { TUNNEL } from "@shared/tunnels";
import { miningAt } from "../src/activities";
import ActivityScreen from "../src/components/ActivityScreen";
import MiniGameScreen from "../src/components/miniGames/MiniGame";
import { MINI_PICTURES, PRELOAD_IMAGES } from "../src/icons";
import { type MiniGameId, bestOf, digScore, keepBest } from "../src/miniGames/score";
import { setOn } from "../src/switches";

// Covers docs/design/mini-games.md: the games' pages and screens (their own rules are in mini-games-rules.test.ts).

const M = balance.miniGames;
const server = vi.fn();
const page = (game: MiniGameId) => render(<MiniGameScreen game={game} farmer="Wren" items={[]} />);
/** In steps, so the page redraws between frames as it does on the phone. */
const pass = async (ms: number) => {
  for (let t = 0; t < ms; t += 50) await act(() => vi.advanceTimersByTimeAsync(50));
};
const button = (name: string | RegExp) => screen.getByRole("button", { name });
async function start() {
  fireEvent.click(button("Play"));
  await pass(50);
  fireEvent.click(button("Start"));
  await pass(50);
}
const tile = (name: RegExp) => screen.queryAllByRole("button", { name });
const score = () => Number(screen.getByTestId("score").textContent);
/** Digs where it glints, then at whole rock spread out, until it's over. */
async function dig() {
  for (let n = 0; n < M.dig.swings && !screen.queryByText("That's everything!"); n++) {
    const whole = tile(/whole$/);
    fireEvent.pointerDown(tile(/glints/)[0] ?? whole[(n * 7) % whole.length]!);
    await pass(50);
  }
}

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  vi.stubGlobal("fetch", server);
  server.mockClear();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  setOn("calm", false);
  setOn("beta", false);
});

describe("MINI-1: where they are", () => {
  it.each([["tug-of-war", "Tug of War"], ["dig-site", "Dig Site"], ["chop-chop", "Chop Chop"]] as const)("%s has its page, and fills the screen when played", async (game, name) => {
    page(game);
    expect(screen.getByText("No best score yet")).toBeInTheDocument();
    fireEvent.click(button("Play"));
    expect(screen.getByRole("dialog", { name })).toHaveClass("fixed", "inset-0");
    fireEvent.click(button("Close"));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
  it("with Beta features on, mining has its button and Auto, as with them off", async () => {
    server.mockResolvedValue(Response.json({ items: [{ itemId: "pickaxe", quantity: 1 }] }));
    setOn("beta", true);
    render(<ActivityScreen activity={miningAt(TUNNEL)} stats={{ energy: { current: 1000, max: 1000 }, health: { current: 10, max: 10 } }} items={[{ itemId: "pickaxe", quantity: 1 }]} onStats={() => {}} onRefresh={() => {}} onOffline={() => {}} />);
    await pass(100);
    expect(button(/Swing your pickaxe/)).toBeEnabled();
    expect(button("Auto")).toBeEnabled();
    expect(screen.queryByRole("button", { name: /Dig Site/ })).toBeNull();
  });
});

describe("MINI-2, MINI-4, MINI-9, MINI-12: a round of Dig Site", () => {
  it("scores what's found, keeps the best, plays again, and never asks the server", async () => {
    page("dig-site");
    await start();
    expect(screen.getByText("Found 0 of 5 · 0")).toBeInTheDocument();
    await dig();
    const [, found, swings] = [0, Number(/Found (\d)/.exec(screen.getByRole("status").textContent!)![1]), Number(/(\d+) of 15 swings/.exec(document.body.textContent!)![1])];
    await pass(2000);
    expect(score()).toBe(digScore(found, M.rounds.finds, swings));
    expect(screen.getByRole("heading", { name: "New best!" })).toBeInTheDocument();
    expect(bestOf("dig-site", "Wren")).toBe(score());
    fireEvent.click(button("Play again"));
    await pass(50);
    expect(screen.getByText("Found 0 of 5 · 0")).toBeInTheDocument();
    expect(tile(/whole$/)).toHaveLength(36);
    expect(server).not.toHaveBeenCalled();
  });
  it("a score that isn't the best says what is", async () => {
    keepBest("dig-site", "Wren", 9000);
    page("dig-site");
    expect(screen.getByText("Your best: 9000")).toBeInTheDocument();
    await start();
    await dig();
    await pass(2000);
    expect(screen.getByRole("heading", { name: "Your score" })).toBeInTheDocument();
    fireEvent.click(button("Done"));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
  it("the way out asks and waits meanwhile, and leaving counts for nothing", async () => {
    page("dig-site");
    await start();
    fireEvent.click(button("Close"));
    expect(screen.getByText("This round won't count.")).toBeInTheDocument();
    fireEvent.pointerDown(tile(/whole$/)[0]!);
    expect(tile(/whole$/)).toHaveLength(36);
    fireEvent.click(button("Keep playing"));
    await dig();
    fireEvent.click(button("Close"));
    fireEvent.click(button("Leave"));
    await pass(3000);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(bestOf("dig-site", "Wren")).toBe(0);
  });
  it("another app over it makes it wait", async () => {
    page("dig-site");
    await start();
    vi.spyOn(document, "hidden", "get").mockReturnValue(true);
    act(() => void document.dispatchEvent(new Event("visibilitychange")));
    expect(screen.getByRole("heading", { name: "Leave the game?" })).toBeInTheDocument();
  });
});

describe("MINI-7: a round of Tug of War", () => {
  it("five fish, each a fight of its own, and a score for those landed", async () => {
    page("tug-of-war");
    await start();
    expect(screen.getByText("Casting…")).toBeInTheDocument();
    let held = false;
    for (let t = 0; t < 120_000 && !screen.queryByTestId("score"); t += 50) {
      const reel = screen.queryByRole("button", { name: "Reel" });
      const want = !!screen.queryByText("Hold to reel");
      if (reel && want !== held) {
        if (want) fireEvent.pointerDown(reel);
        else fireEvent.pointerUp(reel);
        held = want;
      }
      await pass(50);
    }
    expect(score()).toBeGreaterThan(4 * M.score.fish);
    expect(score()).toBeLessThan(5 * (M.score.fish + M.score.second * M.tug.seconds));
  });
  it("a fish held on to gets away, and scores nothing", async () => {
    page("tug-of-war");
    await start();
    await pass(800);
    fireEvent.pointerDown(button("Reel")); // and never lets go
    vi.spyOn(Math, "random").mockReturnValue(0);
    for (let t = 0; t < 30_000 && !screen.queryByText("It got away."); t += 50) await pass(50);
    expect(screen.getByText("It got away.")).toBeInTheDocument();
    expect(screen.getByText("Fish 1 of 5 · 0")).toBeInTheDocument();
  });
});

describe("MINI-10: a round of Chop Chop", () => {
  const sideNow = () => {
    const rows = [...screen.getByTestId("tree").children].slice(0, 2).map((r) => r.querySelector<HTMLElement>("[data-branch]")?.dataset.branch);
    return rows.includes("left") ? "right" : "left";
  };
  it("chops, beehives and the seconds left", async () => {
    page("chop-chop");
    await start();
    let hives = 0;
    for (let n = 0; n < M.rounds.logs * M.chop.chopsPerLog; n++) {
      const at = sideNow();
      fireEvent.pointerDown(button(`Chop from the ${at}`));
      expect(screen.getByTestId("chopper")).toHaveAttribute("data-side", at);
      const hive = screen.queryByRole("button", { name: "Catch the beehive" });
      if (hive) {
        fireEvent.pointerDown(hive);
        hives++;
      }
      await pass(50);
    }
    expect(hives).toBe(M.chop.hives);
    expect(screen.getByText("Timber!")).toBeInTheDocument();
    await pass(1500);
    const base = 20 * M.score.chop + hives * M.score.hive;
    expect(score()).toBeGreaterThan(base);
    expect(score()).toBeLessThanOrEqual(base + M.chop.seconds * M.score.second);
  });
  it("a branch ends it, and what came before counts", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0.1); // a branch on the left, every time, from the third piece
    page("chop-chop");
    await start();
    for (let n = 0; n < 5; n++) {
      fireEvent.pointerDown(button("Chop from the right"));
      await pass(50);
    }
    fireEvent.pointerDown(button("Chop from the left"));
    await pass(50);
    expect(screen.getByText("Bonk!")).toBeInTheDocument();
    await pass(1500);
    expect(score()).toBe(5 * M.score.chop);
  });
  it("the clock waits for the first chop, then runs out", async () => {
    page("chop-chop");
    await start();
    await pass(3000);
    expect(screen.getByText(`${M.chop.seconds}s`)).toBeInTheDocument();
    fireEvent.pointerDown(button(`Chop from the ${sideNow()}`));
    await pass(M.chop.seconds * 1000 + 300);
    expect(screen.getByText("Time's up!")).toBeInTheDocument();
  });
  it("MINI-13: with Reduce motion the clock runs slower, and nothing shakes", async () => {
    setOn("calm", true);
    page("chop-chop");
    await start();
    fireEvent.pointerDown(button(`Chop from the ${sideNow()}`));
    await pass(9_500);
    expect(screen.getByText(`${Math.ceil(M.chop.seconds - 9.5 * M.calmSpeed)}s`)).toBeInTheDocument();
    const css = readFileSync(path.join(import.meta.dirname, "../src/index.css"), "utf8");
    const calm = css.slice(css.indexOf("html.calm {"));
    for (const c of ["pull", "knock", "glint", "drop", "fly", "rise"]) expect(calm).toMatch(new RegExp(`\\.mini-${c},[^}]*animation: none;`));
  });
});

describe("DS-6: the mini games' pictures", () => {
  it("are all there, and only read by whoever plays", () => {
    for (const file of Object.values(MINI_PICTURES).flat()) {
      expect(existsSync(path.join(import.meta.dirname, "../public", file)), file).toBe(true);
      expect(PRELOAD_IMAGES).not.toContain(file);
    }
  });
});
