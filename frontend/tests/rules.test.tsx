import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AppShell from "../src/components/AppShell";
import HayThereScreen from "../src/components/HayThereScreen";
import MiniGameScreen from "../src/components/miniGames/MiniGame";
import RulesButton, { hideRules } from "../src/components/Rules";
import RoomScreen from "../src/components/rooms/RoomScreen";
import { pageFor, wordsOf } from "../src/library";
import { GAME_PAGES, LIBRARY_PAGE } from "../src/libraryPages";
import { PAGES } from "../src/menus";
import { GAMES } from "../src/rooms/games";
import { createRoom, leaveRoom } from "../src/rooms/live";
import type { LiveGame } from "../src/rooms/game";
import { Room } from "../src/rooms/room";
import { Network, Server, depsFor, person } from "./helpers/pretendPhones";

// Covers docs/ux/library.md LIBUI-11 and what the games say of it (ROOM-27, MINI-15).

const rulesButton = () => screen.getByRole("button", { name: "Rules" });
/** In steps, so the page redraws between frames as it does on the phone. */
const pass = async (ms: number) => {
  for (let t = 0; t < ms; t += 50) await act(async () => void (await vi.advanceTimersByTimeAsync(50)));
};
beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  hideRules(false);
});

describe("LIBUI-11: Rules on every game", () => {
  it("every game at the casino, and Solitaire, opens its library page's words; tools and pages that aren't games don't", () => {
    const casino = (Object.keys(PAGES) as (keyof typeof PAGES)[]).filter((p) => PAGES[p].parent === "lola" && p !== "room");
    expect([...GAME_PAGES].sort()).toEqual([...casino, "solitaire"].sort());
    for (const p of [...GAME_PAGES.map((page) => LIBRARY_PAGE[page]!), ...Object.keys(GAMES).map((id) => `how:${id}`)]) expect(pageFor(p, false), p).not.toBeNull();
    for (const p of ["dice", "life-counter"] as const) expect(GAME_PAGES).not.toContain(p);
  });
  it("says what the library does, with no links, and closes with Got it or Escape", async () => {
    const under = vi.fn();
    window.addEventListener("keydown", under);
    render(<RulesButton page="how:poker" />);
    for (const close of [() => fireEvent.click(screen.getByRole("button", { name: "Got it" })), () => fireEvent.keyDown(window, { key: "Escape" })]) {
      fireEvent.click(rulesButton());
      const popup = screen.getByRole("dialog", { name: "How to play Poker" });
      const said = popup.textContent!.replace(/\s+/g, "");
      for (const line of pageFor("how:poker", false)!.parts.flatMap((p) => p.lines ?? [])) if (typeof line === "string" && !line.includes("[[")) expect(said).toContain(line.replace(/\s+/g, ""));
      expect(popup.textContent).toContain("Poker is played in a room, by 2 to 8.");
      expect(popup.textContent).not.toContain("[[");
      expect(within(popup).getAllByRole("button")).toHaveLength(1);
      close();
      await pass(300);
      expect(screen.queryByRole("dialog")).toBeNull();
    }
    expect(under).not.toHaveBeenCalled(); // Escape never reaches the game under it
    window.removeEventListener("keydown", under);
    expect(wordsOf(pageFor("how:poker", false)!)).toContain("Two pair");
  });
  it("shows a page's tables", () => {
    render(<RulesButton page="how:solitaire" />);
    fireEvent.click(rulesButton());
    const parts = pageFor("how:solitaire", false)!.parts.filter((p) => p.table);
    expect(within(screen.getByRole("dialog")).queryAllByRole("table")).toHaveLength(parts.length);
    cleanup();
    render(<RulesButton page="how:energy" />);
    fireEvent.click(rulesButton());
    expect(within(screen.getByRole("dialog")).getAllByRole("table").length).toBeGreaterThan(0);
  });
  it("LIBUI-7: takes the Library button's place on a game's page", () => {
    const menu = { name: "Slots", bannerSrc: undefined, bannerAlt: "", player: {}, library: "how:slots" };
    const { rerender } = render(<AppShell menu={{ ...menu, rules: true } as never}>x</AppShell>);
    expect(screen.getAllByRole("button", { name: "Rules" }).length).toBeGreaterThan(0);
    expect(screen.queryByRole("button", { name: /^Library/ })).toBeNull();
    rerender(<AppShell menu={menu as never}>x</AppShell>);
    expect(screen.queryByRole("button", { name: "Rules" })).toBeNull();
  });
  it("isn't there while the hen flies", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ runId: "r", stats: { energy: { current: 90, max: 100 }, health: { current: 1, max: 1 } } })));
    render(
      <>
        <RulesButton look="page" page="how:hay-there" />
        <HayThereScreen farmer="Wren" stats={{ energy: { current: 100, max: 100 }, health: { current: 1, max: 1 } }} onItems={() => {}} onStats={() => {}} onOffline={() => {}} />
      </>,
    );
    const shown = () => !screen.getByText("Rules").closest("button")!.className.includes("invisible");
    expect(shown()).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: /^Fly/ }));
    await pass(50);
    expect(shown()).toBe(false);
  });
});

describe("ROOM-27: in a room", () => {
  const turns = Object.keys(GAMES).filter((id) => !GAMES[id]!.rules.together);
  it.each(turns)("%s has its rules on its screen, with the turn's clock, and the game goes on", async (id) => {
    const room = Room.create({ ...depsFor("Hana", new Server(), new Network()), random: () => 0, games: Object.fromEntries(Object.entries(GAMES).map(([k, g]) => [k, g.rules])) }, person("Hana"));
    room.addVillager("lola");
    room.pickGame(id);
    room.start();
    const Screen = GAMES[id]!.Screen;
    const Shown = () => <Screen room={room} view={room.get()} onDone={() => {}} />;
    const { rerender } = render(<Shown />);
    room.subscribe(() => act(() => rerender(<Shown />)));
    for (let i = 0; i < 400 && ((GAMES[id]!.rules as LiveGame).turn(room.get().state.play) !== room.get().me || !room.get().clock); i++) await pass(100);
    await pass(300);
    fireEvent.click(rulesButton());
    const popup = screen.getByRole("dialog", { name: `How to play ${GAMES[id]!.rules.name}` });
    const left = () => Number(/^\d+/.exec(within(popup).getByRole("timer").textContent!)![0]);
    const before = left();
    await pass(3000);
    expect(left()).toBeLessThan(before);
    room.pause();
  });
  it("is there while everyone picks", async () => {
    createRoom(person("Hana"));
    render(<RoomScreen farmer="Hana" onBack={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: /Golf/ }));
    fireEvent.click(rulesButton());
    expect(screen.getByRole("dialog", { name: "How to play Golf" })).toBeInTheDocument();
    cleanup();
    act(() => leaveRoom("Hana"));
  });
});

describe("MINI-15: in a mini game", () => {
  it("the game waits while they're open", async () => {
    render(<MiniGameScreen game="chop-chop" farmer="Wren" items={[]} />);
    fireEvent.click(screen.getByRole("button", { name: "Play" }));
    expect(screen.queryByRole("button", { name: "Rules" })).toBeNull(); // it already says how to play
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    fireEvent.pointerDown(screen.getByRole("button", { name: "Chop from the right" }));
    await pass(1500);
    fireEvent.click(rulesButton());
    const clock = () => screen.getByText(/^\d+s$/).textContent!.slice(0, -1);
    await pass(100);
    const before = clock();
    await pass(4000);
    expect(clock()).toBe(before);
    fireEvent.click(screen.getByRole("button", { name: "Got it" }));
    await pass(4000);
    expect(Number(clock())).toBeLessThan(Number(before));
  });
});
