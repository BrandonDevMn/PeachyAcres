import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_AVATAR } from "@shared/avatar";
import { castLine, milkCow, takeTurn, waterSlots } from "../src/api";
import { FLINCH, FLINCH_MS, HOP, MOVES, MOVE_MS, SLUMP, tracks } from "../src/avatarMoves";
import AvatarFigure from "../src/components/AvatarFigure";
import { AUTO_GAP_MS, CALM_AUTO_GAP_MS } from "../src/components/ActivityScreen";
import { BATTLE_AUTO_GAP_MS } from "../src/components/BattleScreen";
import { setMyTools } from "../src/myTools";
import { setOn } from "../src/switches";
import { TOOL_DONE_EVENT, TOOL_USE_EVENT, type Reaction, type UsedTool, reactionTo, toolFor } from "../src/toolUse";

// Covers docs/ux/avatar.md, how the avatar moves (AVATAR-14, AVATAR-15, AVATAR-17, AVATAR-22, AVATAR-25).

const played: { on: Element; how: Keyframe[]; timing: KeyframeAnimationOptions }[] = [];
beforeEach(() => {
  played.length = 0;
  const blank = (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) });
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({ clearRect: vi.fn(), drawImage: vi.fn(), getImageData: blank, putImageData: vi.fn() } as unknown as never);
  vi.stubGlobal("ImageData", class { constructor(readonly data: Uint8ClampedArray, readonly width: number, readonly height: number) {} });
  HTMLImageElement.prototype.decode = async () => {};
  Element.prototype.animate = function (this: Element, how: Keyframe[], timing: KeyframeAnimationOptions) {
    played.push({ on: this, how, timing });
    return { cancel: vi.fn() } as unknown as Animation;
  } as never;
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  delete (Element.prototype as { animate?: unknown }).animate;
  setMyTools(null);
  setOn("calm", false);
});

const use = (kind: UsedTool) => act(() => void window.dispatchEvent(new CustomEvent(TOOL_USE_EVENT, { detail: kind })));
const done = (how: Reaction | null) => act(() => void window.dispatchEvent(new CustomEvent(TOOL_DONE_EVENT, { detail: how })));
const pass = (ms: number) => act(() => void vi.advanceTimersByTime(ms));
const reactions = () => played.flatMap(({ how }) => (how === HOP ? "hop" : how === SLUMP ? "slump" : how === FLINCH ? "flinch" : []));
const KINDS = Object.keys(MOVES) as UsedTool[];

describe("AVATAR-14: a move for every tool", () => {
  it.each(KINDS)("%s: starts and ends in the same pose, shorter than Auto's pauses", (kind) => {
    const poses = MOVES[kind];
    expect([poses[0]!.at, poses.at(-1)!.at]).toEqual([0, 1]);
    // A swing goes all the way round, so it may end whole turns on.
    const [first, end] = [poses[0]!, poses.at(-1)!];
    expect([end.sleeve - first.sleeve, end.forearm - first.forearm, end.tool - first.tool].map((turn) => turn % 360)).toEqual([0, 0, 0]);
    expect(end.lean).toBe(first.lean);
    expect(poses.map((p) => p.at)).toEqual([...poses.map((p) => p.at)].sort((a, b) => a - b));
    for (const track of Object.values(tracks(kind))) expect(track).toHaveLength(poses.length);
    expect(MOVE_MS).toBeLessThan(Math.min(AUTO_GAP_MS, CALM_AUTO_GAP_MS, BATTLE_AUTO_GAP_MS));
  });

  it("holds the tool in use, or the Wooden one while it isn't known, and puts it away after", () => {
    vi.useFakeTimers();
    render(<AvatarFigure avatar={DEFAULT_AVATAR} armor={null} acts />);
    expect(screen.queryByTestId("avatar-tool")).not.toBeInTheDocument();
    use("pickaxe");
    expect(screen.getByTestId("avatar-tool")).toHaveAttribute("src", "/icons/item-pickaxe.png");
    expect(played).toHaveLength(4);
    pass(MOVE_MS);
    expect(screen.queryByTestId("avatar-tool")).not.toBeInTheDocument();
    setMyTools([{ id: null, itemId: "gold-pickaxe", inUse: true, usesLeft: 5, uses: 5 }] as never);
    use("pickaxe");
    expect(screen.getByTestId("avatar-tool")).toHaveAttribute("src", "/icons/item-gold-pickaxe.png");
  });

  it("knows the tool from the action, and an attack from a meal, a scroll or running", () => {
    expect(["/me/fishing/casts", "/me/mining/swings", "/me/foraging/forages", "/me/field/plantings", "/me/field/waterings", "/me/field/all", "/me/cows/milkings", "/me/chickens/gatherings", "/me/dogs/adventures"].map((p) => toolFor(p, "{}"))).toEqual([
      "fishing-pole", "pickaxe", "axe", "watering-can", "watering-can", "watering-can", "milk-pail", "milk-pail", "milk-pail",
    ]);
    expect(toolFor("/me/battle/turns", JSON.stringify({ action: "attack" }))).toBe("sword");
    expect(toolFor("/me/battle/turns", JSON.stringify({ action: "item", itemId: "firebolt-scroll" }))).toBeNull();
    expect(toolFor("/me/sleep", undefined)).toBeNull();
  });
});

describe("AVATAR-14: the arm goes up behind, never past the face", () => {
  it.each(["pickaxe", "axe", "fishing-pole", "sword"] as const)("%s", (kind) => {
    const [ready, up] = MOVES[kind];
    // From hanging down (90) through straight back (180).
    expect(ready!.sleeve).toBeLessThan(180);
    expect(up!.sleeve).toBeGreaterThan(180);
  });
});

describe("AVATAR-25: breathing and blinking", () => {
  it("a shopkeeper breathes and blinks, and has no arm to swing", () => {
    render(<AvatarFigure avatar={DEFAULT_AVATAR} armor={null} />);
    expect(document.querySelector(".avatar-breathe .avatar-eyes")).toBeInTheDocument();
    use("axe");
    expect(screen.queryByTestId("avatar-arm")).not.toBeInTheDocument();
    expect(played).toEqual([]);
  });

  it("stops during a move", () => {
    vi.useFakeTimers();
    render(<AvatarFigure avatar={DEFAULT_AVATAR} armor={null} acts />);
    const layer = (name: string) => document.querySelector(`[data-layer="${name}"]`)!.className;
    expect([layer("eyes"), layer("lids")].map((c) => /avatar-(eyes|lids)/.test(c))).toEqual([true, true]);
    use("axe");
    expect(layer("eyes")).not.toContain("avatar-eyes");
    expect(layer("lids")).toContain("invisible");
    expect(layer("still")).toContain("invisible");
    pass(MOVE_MS);
    expect(layer("eyes")).toContain("avatar-eyes");
  });
});

describe("AVATAR-15: a hop for a find, a slump for nothing", () => {
  it("comes after the move, whichever of the two is done first", () => {
    vi.useFakeTimers();
    render(<AvatarFigure avatar={DEFAULT_AVATAR} armor={null} acts />);
    use("axe");
    done("hop");
    expect(reactions()).toEqual([]);
    pass(MOVE_MS);
    expect(reactions()).toEqual(["hop"]);
    use("axe");
    pass(MOVE_MS);
    done("slump");
    expect(reactions()).toEqual(["hop", "slump"]);
    use("watering-can");
    done(null);
    pass(MOVE_MS);
    expect(reactions()).toHaveLength(2);
  });

  it("another go while it moves starts again, with only its own answer", () => {
    vi.useFakeTimers();
    render(<AvatarFigure avatar={DEFAULT_AVATAR} armor={null} acts />);
    use("axe");
    done("slump");
    pass(MOVE_MS / 2);
    use("axe");
    pass(MOVE_MS / 2);
    expect(screen.getByTestId("avatar-tool")).toBeInTheDocument();
    done("hop");
    pass(MOVE_MS / 2);
    expect(reactions()).toEqual(["hop"]);
  });

  it("what counts as finding something", () => {
    const fish = { itemId: "trout", quantity: 1 };
    expect([reactionTo("/me/fishing/casts", { catch: fish }), reactionTo("/me/mining/swings", { finds: [fish] }), reactionTo("/me/foraging/forages", { finds: [], find: null })]).toEqual(["hop", "hop", "slump"]);
    expect([{ fruit: [fish] }, { fruit: [] }, {}].map((a) => reactionTo("/me/field/waterings", a))).toEqual(["hop", null, null]);
    expect([{ milked: [{ milk: false }, { milk: true }] }, { gathered: [{ egg: false }] }, { adventures: [{ found: fish }] }].map((a) => reactionTo("/me/cows/milkings", a))).toEqual(["hop", "slump", "hop"]);
    expect(reactionTo("/me/sleep", {})).toBeUndefined();
  });

  it("AVATAR-22: in a fight, winning, losing and being hit, whatever the turn was", () => {
    const turn = (status: string, ...types: string[]) => reactionTo("/me/battle/turns", { battle: { status }, events: types.map((type) => ({ type })) });
    expect([turn("active", "you_hit", "enemy_miss"), turn("active", "you_hit", "enemy_hit"), turn("won", "you_hit"), turn("lost", "enemy_hit")]).toEqual([null, "flinch", "hop", "slump"]);
  });

  it("the game's own actions tell it, and a refused one only moves it", async () => {
    const heard: unknown[] = [];
    const hear = (e: Event) => heard.push([e.type, (e as CustomEvent).detail]);
    for (const name of [TOOL_USE_EVENT, TOOL_DONE_EVENT]) window.addEventListener(name, hear);
    let answer = () => Response.json({ catch: null, finds: [], stats: {} });
    vi.stubGlobal("fetch", vi.fn(async () => answer()));
    await castLine("lazy-lure-pond" as never);
    answer = () => Response.json({ milked: [{ cowId: "c", milk: true }] });
    await milkCow("c");
    answer = () => Response.json({ fruit: [], slots: [] });
    await waterSlots();
    answer = () => Response.json({ battle: { status: "won" }, events: [] });
    await takeTurn({ battleId: "b", turn: 1, requestId: "r", action: "attack" });
    answer = () => Response.json({ error: { code: "too_tired", message: "Too tired" } }, { status: 409 });
    await milkCow("c");
    await vi.waitFor(() => expect(heard).toHaveLength(9));
    expect(heard.filter(([type]: any) => type === TOOL_USE_EVENT).map(([, d]: any) => d)).toEqual(["fishing-pole", "milk-pail", "watering-can", "sword", "milk-pail"]); // any: event pairs
    expect(heard.filter(([type]: any) => type === TOOL_DONE_EVENT).map(([, d]: any) => d)).toEqual(["slump", "hop", null, "hop"]);
    for (const name of [TOOL_USE_EVENT, TOOL_DONE_EVENT]) window.removeEventListener(name, hear);
  });
});

describe("AVATAR-22: hit in a fight", () => {
  it("it's knocked back and up again, before the next turn", () => {
    vi.useFakeTimers();
    render(<AvatarFigure avatar={DEFAULT_AVATAR} armor={null} acts />);
    done("flinch");
    expect(reactions()).toEqual(["flinch"]);
    expect([FLINCH[0], FLINCH.at(-1)]).toEqual([{ transform: "none" }, { transform: "none" }]);
    expect(FLINCH_MS).toBeLessThan(BATTLE_AUTO_GAP_MS);
  });
});

describe("AVATAR-17, DS-12: Reduce motion", () => {
  it("no hops or slumps, and it only holds the tool", () => {
    vi.useFakeTimers();
    setOn("calm", true);
    render(<AvatarFigure avatar={DEFAULT_AVATAR} armor={null} acts />);
    use("sword");
    expect(screen.getByTestId("avatar-tool")).toBeInTheDocument();
    for (const { how, timing } of played) {
      expect(how[0]!.transform).toBe(how.at(-1)!.transform);
      expect(timing.duration).toBe(0);
    }
    done("hop");
    pass(MOVE_MS);
    expect(reactions()).toEqual([]);
    expect(screen.queryByTestId("avatar-tool")).not.toBeInTheDocument();
  });
});
