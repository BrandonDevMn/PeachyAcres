import type { Battle } from "@shared/types";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ActResult, Activity } from "../src/activities";
import { fishingAt, foragingAt, miningAt } from "../src/activities";
import ActivityScreen from "../src/components/ActivityScreen";
import BattleScreen from "../src/components/BattleScreen";
import { playSound } from "../src/sound";
import { POND } from "@shared/ponds";
import { TUNNEL } from "@shared/tunnels";
import { WOODLAND } from "@shared/woodlands";

// Covers docs/ux/misc.md MISC-13: which taps make which sound.

vi.mock("../src/sound", () => ({ playSound: vi.fn(async () => {}) }));
beforeEach(() => vi.mocked(playSound).mockClear());

const stats = (energy: number) => ({ energy: { current: energy, max: 1000 }, health: { current: 10, max: 10 } });
const TOOLS = ["fishing-pole", "pickaxe", "axe", "sword"].map((itemId) => ({ itemId, quantity: 1 }));

describe("MISC-13: a go", () => {
  const show = (activity: Activity, energy: number) => {
    vi.stubGlobal("fetch", vi.fn(async (url: string) => (url.endsWith("/inventory") ? Response.json({ items: TOOLS }) : new Response("", { status: 404 }))));
    const act = vi.fn(async (): Promise<ActResult> => ({ kind: "done", finds: [], stats: stats(energy) }));
    render(<ActivityScreen activity={{ ...activity, act }} stats={stats(energy)} onStats={() => {}} onOffline={() => {}} onRefresh={() => {}} onGo={() => {}} />);
    return act;
  };

  it.each([
    ["fishing", fishingAt(POND), /Cast your line/],
    ["mining", miningAt(TUNNEL), /Swing your pickaxe/],
    ["foraging", foragingAt(WOODLAND), /^Forage/],
  ] as const)("%s has its own, once, found something or not", async (skill, activity, button) => {
    const act = show(activity, 500);
    await waitFor(() => expect(screen.getByRole("button", { name: button })).toBeEnabled());
    await userEvent.click(screen.getByRole("button", { name: button }));
    expect(act).toHaveBeenCalledOnce();
    expect(vi.mocked(playSound).mock.calls).toEqual([[skill]]);
  });

  it("too tired to go: none", async () => {
    const act = show(fishingAt(POND), 1);
    await waitFor(() => expect(screen.getByRole("button", { name: /Cast your line/ })).toBeEnabled());
    await userEvent.click(screen.getByRole("button", { name: /Cast your line/ }));
    expect(act).not.toHaveBeenCalled();
    expect(playSound).not.toHaveBeenCalled();
  });
});

describe("MISC-13: a battle", () => {
  it("Attack swings; Run doesn't", async () => {
    const battle = { id: "b1", enemy: "sasquatch", enemyHp: 6, enemyHpMax: 6, turn: 0, status: "active", placeId: "mosslantern-depths" } as Battle;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => (url.endsWith("/turns") ? Response.json({ battle: { ...battle, turn: 1 }, events: [], stats: stats(500) }) : Response.json({ items: TOOLS }))),
    );
    render(<BattleScreen battle={battle} player={{ userName: "Wren", iconId: "fox", stats: stats(500) }} onStats={() => {}} onDone={() => {}} onOffline={() => {}} />);
    await waitFor(() => expect(screen.getByRole("button", { name: /^Attack/ })).toBeEnabled());
    await userEvent.click(screen.getByRole("button", { name: /^Attack/ }));
    expect(vi.mocked(playSound).mock.calls).toEqual([["sword"]]);
    await waitFor(() => expect(screen.getByRole("button", { name: "Run" })).toBeEnabled());
    await userEvent.click(screen.getByRole("button", { name: "Run" }));
    expect(playSound).toHaveBeenCalledOnce();
  });
});
