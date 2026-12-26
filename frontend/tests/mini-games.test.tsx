import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { balance } from "@shared/balance";
import { POND } from "@shared/ponds";
import { TUNNEL } from "@shared/tunnels";
import type { MiniFinishResponse, MiniStartResponse, StageSkill, StageView } from "@shared/types";
import { WOODLAND } from "@shared/woodlands";
import { fishingAt, foragingAt, miningAt } from "../src/activities";
import ActivityScreen from "../src/components/ActivityScreen";
import { OUT_OF_ENERGY_EVENT } from "../src/energy";
import { FIRST_FISH_EVENT } from "../src/fisheDex";
import { MINI_PICTURES, PRELOAD_IMAGES } from "../src/icons";
import { keptKey } from "../src/miniGames/kept";
import { readPhone, writePhone } from "../src/phoneStore";
import { setOn } from "../src/switches";

// Covers docs/design/mini-games.md (the app; the games' own rules are in mini-games-rules.test.ts, the server's in backend mini-games.test.ts).

const TOOL = { fishing: "fishing-pole", mining: "pickaxe", foraging: "axe" } as const;
const AT = { fishing: () => fishingAt(POND), mining: () => miningAt(TUNNEL), foraging: () => foragingAt(WOODLAND) };
const stats = (energy: number) => ({ energy: { current: energy, max: 1000 }, health: { current: 10, max: 10 } });
const stone = (go: number) => ({ go, itemId: "stone" as const });

/** A page with a server behind it: `finds` is what the next round holds. */
function page(skill: StageSkill, { energy = 1000, finds = [] as MiniStartResponse["finds"], finish = { finds: [] } as MiniFinishResponse | 409, refuse = "", stage = undefined as StageView | undefined, pick = undefined as number | undefined } = {}) {
  const calls: { at: string; body: unknown }[] = [];
  const onOffline = vi.fn();
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const at = url.replace("/api/v1", "");
      if (at === "/me/inventory") return Response.json({ items: [{ itemId: TOOL[skill], quantity: 1 }] });
      calls.push({ at, body: JSON.parse(String(init?.body)) });
      if (at === "/me/mini-games") return refuse ? Response.json({ error: { code: "in_battle", message: refuse } }, { status: 409 }) : Response.json({ roundId: "r1", goes: 5, finds, stats: stats(energy - 300) }, { status: 201 });
      if (at === "/me/mini-games/finishes") return finish === 409 ? Response.json({ error: { code: "game_over", message: "This round is over." } }, { status: 409 }) : Response.json(finish);
      throw new Error(`unexpected ${url}`);
    }),
  );
  function Page() {
    const [now, setNow] = useState(stats(energy));
    return <ActivityScreen activity={AT[skill]()} stats={now} items={[{ itemId: TOOL[skill], quantity: 1 }]} stage={stage} pick={pick} onStats={setNow} onRefresh={() => {}} onOffline={onOffline} farmer="Wren" />;
  }
  return { calls, onOffline, ...render(<Page />) };
}
/** In steps, so the page redraws between frames as it does on the phone. */
const pass = async (ms: number) => {
  for (let t = 0; t < ms; t += 50) await act(() => vi.advanceTimersByTimeAsync(50));
};
const button = (name: string | RegExp) => screen.getByRole("button", { name });
async function start() {
  await pass(100);
  fireEvent.click(button(/^Play/));
  await pass(100);
  fireEvent.click(button("Start"));
  await pass(50);
}
const tile = (name: RegExp) => screen.queryAllByRole("button", { name });

beforeEach(() => {
  vi.useFakeTimers();
  setOn("beta", true);
});
afterEach(() => {
  vi.useRealTimers();
  writePhone(keptKey("Wren"), null);
});

describe("MINI-1, MISC-18: Play in place of the button and Auto", () => {
  it.each([["fishing", "Tug of War", /Cast your line/], ["mining", "Dig Site", /Swing your pickaxe/], ["foraging", "Chop Chop", /Forage/]] as const)("%s", async (skill, name, old) => {
    page(skill);
    await pass(100);
    expect(button(new RegExp(`Play ${name}.*5 goes · 300 energy`))).toBeEnabled();
    expect(screen.queryByRole("button", { name: old })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Auto" })).not.toBeInTheDocument();
    act(() => setOn("beta", false));
    expect(screen.queryByRole("button", { name: /^Play/ })).not.toBeInTheDocument();
    expect(button(old)).toBeEnabled();
    expect(button("Auto")).toBeEnabled();
  });

  it("MINI-2: fewer goes with less energy, and none opens Out of energy", async () => {
    const some = page("mining", { energy: 130 });
    await pass(100);
    expect(button(/2 goes · 120 energy/)).toBeEnabled();
    some.unmount();
    const { calls } = page("mining", { energy: 59 });
    await pass(100);
    const asked = vi.fn();
    window.addEventListener(OUT_OF_ENERGY_EVENT, asked, { once: true });
    fireEvent.click(button(/^Play/));
    await pass(100);
    expect([asked.mock.calls.length, calls.length]).toEqual([1, 0]);
  });

  it("sends a stage gone back to, and says why it's refused", async () => {
    const { calls } = page("mining", { refuse: "Finish your battle first.", stage: { skill: "mining", world: 1, stage: 3, catches: 0, needed: 10 }, pick: 1 });
    await pass(100);
    fireEvent.click(button(/^Play/));
    await pass(100);
    expect(calls).toEqual([{ at: "/me/mini-games", body: { skill: "mining", stage: { world: 1, stage: 1 } } }]);
    expect(screen.getByText("Finish your battle first.")).toBeInTheDocument();
  });

  it("with nothing in the rock it says so, with no game", async () => {
    page("mining");
    await pass(100);
    fireEvent.click(button(/^Play/));
    await pass(100);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByTestId("latest-find")).toHaveAttribute("data-found", "false");
  });
});

describe("MINI-9, MINI-12: Dig Site on the page", () => {
  it("fills the screen; digging up everything ends it, and the page shows the finds", async () => {
    const { calls } = page("mining", { finds: [stone(1), { go: 1, itemId: "coal" }, stone(3)], finish: { finds: [{ itemId: "stone", quantity: 2 }, { itemId: "coal", quantity: 1 }] } });
    await start();
    expect(screen.getByRole("dialog", { name: "Dig Site" })).toHaveClass("fixed", "inset-0");
    expect(screen.getByText("Found 0 of 2")).toBeInTheDocument();
    for (let n = 0; n < balance.miniGames.dig.swings && !screen.queryByText("That's everything!"); n++) {
      // Every tile's place is random, so this looks where it glints, then at whole rock spread out.
      const whole = tile(/whole$/);
      fireEvent.pointerDown(tile(/glints/)[0] ?? whole[(n * 7) % whole.length]!);
      await pass(50);
    }
    const kept = readPhone<{ kept: number[] }>(keptKey("Wren"))?.kept ?? [];
    await pass(2000);
    expect(calls.at(-1)).toEqual({ at: "/me/mini-games/finishes", body: { roundId: "r1", kept } });
    expect(readPhone(keptKey("Wren"))).toBeNull();
    expect(screen.getByText("2 Stone")).toBeInTheDocument();
    fireEvent.click(button("Done"));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByTestId("latest-find")).toHaveTextContent("You found 2 Stone and Coal!");
  });

  it("the way out says what's lost, waits meanwhile, and gives what was earned", async () => {
    const { calls } = page("mining", { finds: [stone(0)] });
    await start();
    fireEvent.click(button("Close"));
    expect(screen.getByText("You keep what you've earned so far. The rest is lost, and so is the energy.")).toBeInTheDocument();
    fireEvent.pointerDown(tile(/whole$/)[0]!);
    expect(tile(/whole$/)).toHaveLength(36);
    fireEvent.click(button("Keep playing"));
    fireEvent.pointerDown(tile(/whole$/)[0]!);
    expect(tile(/whole$/).length).toBeLessThan(36);
    fireEvent.click(button("Close"));
    fireEvent.click(button("Leave"));
    await pass(100);
    expect(calls.at(-1)!.body).toEqual({ roundId: "r1", kept: [] });
    expect(screen.getByRole("heading", { name: "Nothing this time" })).toBeInTheDocument();
    expect(screen.getByText("1 stayed in the rock.")).toBeInTheDocument();
    fireEvent.click(button("Close"));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("another app over it makes it wait", async () => {
    page("mining", { finds: [stone(0)] });
    await start();
    const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
    act(() => void document.dispatchEvent(new Event("visibilitychange")));
    hidden.mockRestore();
    expect(screen.getByRole("heading", { name: "Leave the game?" })).toBeInTheDocument();
  });
});

describe("MINI-5: a round the phone closed on", () => {
  it("gives what it had earned when the page next opens, once", async () => {
    writePhone(keptKey("Wren"), { roundId: "old", kept: [0] });
    const { calls } = page("mining", { finish: { finds: [{ itemId: "stone", quantity: 1 }] } });
    await pass(100);
    expect(calls).toEqual([{ at: "/me/mini-games/finishes", body: { roundId: "old", kept: [0] } }]);
    expect(screen.getByTestId("latest-find")).toHaveTextContent("You found Stone!");
    expect(readPhone(keptKey("Wren"))).toBeNull();
  });

  it("forgets one the server has already ended", async () => {
    writePhone(keptKey("Wren"), { roundId: "old", kept: [0] });
    page("mining", { finish: 409 });
    await pass(100);
    expect(readPhone(keptKey("Wren"))).toBeNull();
    expect(button(/^Play/)).toBeEnabled();
  });

  it("with no connection it's kept for next time", async () => {
    const { onOffline } = page("mining", { finds: [stone(0)] });
    await start();
    writePhone(keptKey("Wren"), { roundId: "r1", kept: [0] });
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new TypeError("offline"))));
    fireEvent.click(button("Close"));
    fireEvent.click(button("Leave"));
    await pass(100);
    expect(onOffline).toHaveBeenCalled();
    expect(readPhone(keptKey("Wren"))).toEqual({ roundId: "r1", kept: [0] });
  });
});

describe("MINI-7, MINI-8: Tug of War on the page", () => {
  it("each bite is a fight; the fish landed turn over at the end, and a first is told after", async () => {
    const { calls } = page("fishing", { finds: [{ go: 1 }, { go: 3 }], finish: { finds: [{ itemId: "trout", quantity: 2 }], caught: [{ itemId: "trout", rarity: "common", first: true }, { itemId: "trout", rarity: "common" }] } });
    const firsts = vi.fn();
    window.addEventListener(FIRST_FISH_EVENT, firsts);
    await start();
    expect(screen.getByText("Casting…")).toBeInTheDocument();
    await pass(800);
    expect(screen.getByText("No bite")).toBeInTheDocument();
    let held = false;
    let checked = false;
    for (let t = 0; t < 60_000 && !screen.queryByRole("heading", { name: "Your catch" }); t += 50) {
      const reel = screen.queryByRole("button", { name: "Reel" });
      const want = !!screen.queryByText("Hold to reel");
      if (reel && want !== held) {
        if (want) fireEvent.pointerDown(reel);
        else fireEvent.pointerUp(reel);
        held = want;
        if (want && !checked) expect(reel).toHaveAttribute("aria-pressed", "true");
        checked ||= want;
      }
      await pass(50);
    }
    expect(calls.at(-1)!.body).toEqual({ roundId: "r1", kept: [0, 1] });
    expect(screen.getAllByRole("img", { name: "Common catch, face down" })).toHaveLength(2);
    await pass(1500);
    expect(screen.getAllByRole("img", { name: "Trout, Common" })).toHaveLength(2);
    expect(firsts).not.toHaveBeenCalled();
    fireEvent.click(button("Done"));
    expect(firsts).toHaveBeenCalledTimes(1);
    window.removeEventListener(FIRST_FISH_EVENT, firsts);
  });

  it("a fish that gets away is never named", async () => {
    page("fishing", { finds: [{ go: 0 }], finish: { finds: [], caught: [] } });
    await start();
    await pass(800);
    fireEvent.pointerDown(button("Reel")); // and never lets go
    for (let t = 0; t < 30_000 && !screen.queryByText("It got away.") && !screen.queryByText("Got one!"); t += 50) await pass(50);
    fireEvent.click(button("Close"));
    fireEvent.click(button("Leave"));
    await pass(100);
    expect(screen.getByText("1 got away.")).toBeInTheDocument();
    expect(within(screen.getByRole("dialog")).queryByText(/Common|Rare|Epic|Legendary|Mythic/)).not.toBeInTheDocument();
  });
});

describe("MINI-10: Chop Chop on the page", () => {
  const side = () => {
    const rows = [...screen.getByTestId("tree").children].slice(0, 2).map((r) => r.querySelector<HTMLElement>("[data-branch]")?.dataset.branch);
    return rows.includes("left") ? "right" : "left";
  };
  const wood = (go: number) => ({ go, itemId: "oak-wood" as const });

  it("wood as it's chopped, and honey for tapping its beehive", async () => {
    const { calls } = page("foraging", { finds: [wood(0), { go: 0, itemId: "honey" }, wood(4)], finish: { finds: [{ itemId: "oak-wood", quantity: 2 }, { itemId: "honey", quantity: 1 }] } });
    await start();
    for (let n = 0; n < 5 * balance.miniGames.chop.chopsPerGo; n++) {
      const at = side();
      fireEvent.pointerDown(button(`Chop from the ${at}`));
      expect(screen.getByTestId("chopper")).toHaveAttribute("data-side", at);
      expect(screen.getAllByTestId("tree")).toHaveLength(1);
      const hive = screen.queryByRole("button", { name: "Catch the beehive" });
      if (hive) fireEvent.pointerDown(hive);
      await pass(50);
    }
    expect(screen.getByText("Timber!")).toBeInTheDocument();
    await pass(1500);
    expect(calls.at(-1)!.body).toEqual({ roundId: "r1", kept: [1, 0, 2] });
  });

  it("a branch ends it, and what came before is kept", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0.1); // a branch on the left, every time, from the third piece
    const { calls } = page("foraging", { finds: [wood(0), wood(1)] });
    await start();
    for (let n = 0; n < 5; n++) {
      fireEvent.pointerDown(button("Chop from the right"));
      await pass(50);
    }
    fireEvent.pointerDown(button("Chop from the left"));
    await pass(50);
    expect(screen.getByText("Bonk!")).toBeInTheDocument();
    await pass(1500);
    expect(calls.at(-1)!.body).toEqual({ roundId: "r1", kept: [0] });
  });

  it("the clock waits for the first chop, then runs out", async () => {
    page("foraging", { finds: [wood(4)] });
    await start();
    await pass(3000);
    expect(screen.getByText(`${balance.miniGames.chop.seconds}s`)).toBeInTheDocument();
    fireEvent.pointerDown(button(`Chop from the ${side()}`));
    await pass(balance.miniGames.chop.seconds * 1000 + 300);
    expect(screen.getByText("Time's up!")).toBeInTheDocument();
  });

  it("MINI-13: with Reduce motion the clock runs slower, and nothing shakes", async () => {
    setOn("calm", true);
    page("foraging", { finds: [wood(4)] });
    await start();
    fireEvent.pointerDown(button(`Chop from the ${side()}`));
    await pass(9_500);
    expect(screen.getByText(`${Math.ceil(balance.miniGames.chop.seconds - 9.5 * balance.miniGames.calmSpeed)}s`)).toBeInTheDocument();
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
