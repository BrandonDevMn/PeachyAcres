import type { Battle } from "@shared/types";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../src/App";
import BattleScreen from "../src/components/BattleScreen";
import { setOn } from "../src/switches";
import DelvingScreen from "../src/components/DelvingScreen";
import { dateFromDayCount } from "../src/calendar";
import { forgetKnown, known } from "../src/known";
import { setMyTools } from "../src/myTools";
import { asksForEnergy } from "./helpers/energy";
import { openPlace } from "./helpers/nav";

// Covers docs/ux/delving.md, and the battle screen's part of docs/design/delving.md.

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));

beforeEach(() => {
  forgetKnown();
  setMyTools(null);
});
afterEach(() => vi.unstubAllGlobals());

const stats = (energy = 1000, health = 10) => ({ energy: { current: energy, max: 1000 }, health: { current: health, max: 10 } });
const fight = (level: number, enemyHp: number): Battle => ({ id: "d1", enemy: "rattlebones", placeId: "mosslantern-depths", level, enemyHp, enemyHpMax: enemyHp, turn: 0, status: "active" });

const ROLL = [{ type: "initiative", you: 14, enemy: 9, first: "you" }];

function page({ deepest = 5, bag = ["sword"], energy = 1000, refuse = false, down = false, tools = undefined as unknown } = {}) {
  const posts: unknown[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      if (down) return new Response("", { status: 500 });
      if (url === "/api/v1/me/inventory") return Response.json({ items: bag.map((itemId) => ({ itemId, quantity: 1 })), tools });
      if (url === "/api/v1/me/delving") return Response.json({ deepest });
      if (url === "/api/v1/me/delving/fights") {
        posts.push(JSON.parse(String(init!.body)));
        return refuse ? Response.json({ error: { code: "in_battle", message: "You're in a battle! Finish it first." } }, { status: 409 }) : Response.json({ battle: fight(5, 20), events: ROLL, stats: stats(99) }, { status: 201 });
      }
      throw new Error(`unexpected ${url}`);
    }),
  );
  const spies = { onStats: vi.fn(), onBattle: vi.fn(), onGo: vi.fn(), onOffline: vi.fn() };
  function Page() {
    const [pick, setPick] = useState<number | undefined>();
    return <DelvingScreen stats={stats(energy)} skill={{ skill: "combat", level: 2, xp: 5, xpToNext: 20, chance: 61 }} pick={pick} onPick={setPick} {...spies} />;
  }
  render(<Page />);
  return { posts, ...spies };
}
const delve = () => screen.findByRole("button", { name: /^Delve/ });

describe("DELVEUI-2, DELVEUI-5: the level and what waits there", () => {
  it("opens on the deepest; a fifth level is stronger; back and forward go through the cleared ones", async () => {
    page();
    const line = await screen.findByTestId("stage-line");
    expect(line).toHaveTextContent("Stage 05Your deepest");
    const waits = screen.getByRole("region", { name: "What waits here" });
    expect(waits).toHaveTextContent("A stronger monster waits here20 healthOffense 2 · Defense 2 · Initiative 2RattlebonesPond SerpentSasquatch");
    expect(screen.getByRole("button", { name: "Forward a stage" })).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "Back a stage" }));
    expect(line).toHaveTextContent("Stage 04Cleared");
    expect(waits).toHaveTextContent("One of these waits here9 health");
    await userEvent.click(screen.getByRole("button", { name: "Forward a stage" }));
    expect(line).toHaveTextContent("Stage 05Your deepest");
    expect(screen.getByRole("region", { name: "Combat progress" })).toHaveTextContent("Combat Lv 25/20 XP");
  });

  it("a new delver is at 01, with nowhere back", async () => {
    page({ deepest: 1 });
    expect(await screen.findByTestId("stage-line")).toHaveTextContent("Stage 01");
    expect(screen.getByRole("button", { name: "Back a stage" })).toBeDisabled();
  });
});

describe("DELVEUI-3: Delve", () => {
  it("says what it takes, starts at the deepest, or at the level picked", async () => {
    const p = page();
    await waitFor(async () => expect(await delve()).toBeEnabled());
    expect(await delve()).toHaveTextContent("10 energy, then 60 an attack");
    await userEvent.click(await delve());
    await waitFor(() => expect(p.onBattle).toHaveBeenCalledWith(fight(5, 20), ROLL)); // COMBAT-15
    expect(p.onStats).toHaveBeenCalledWith(stats(99));
    expect(p.posts).toEqual([{}]);
  });

  it("at a cleared one it names it; a refusal is said", async () => {
    const p = page({ refuse: true });
    await waitFor(async () => expect(await delve()).toBeEnabled());
    await userEvent.click(screen.getByRole("button", { name: "Back a stage" }));
    await userEvent.click(await delve());
    expect(await screen.findByText("You're in a battle! Finish it first.")).toBeInTheDocument();
    expect(p.posts).toEqual([{ level: 4 }]);
    expect(p.onBattle).not.toHaveBeenCalled();
  });

  it("no connection goes offline", async () => {
    const p = page({ down: true });
    expect(screen.getByRole("status")).toHaveTextContent("Lighting a lantern…");
    await waitFor(() => expect(p.onOffline).toHaveBeenCalled());
  });
});

describe("DELVEUI-4: when it can't", () => {
  it("too little energy to start and attack once opens the pop-up and sends nothing", async () => {
    const p = page({ energy: 60 });
    await asksForEnergy(await delve(), 70);
    expect(p.posts).toEqual([]);
  });

  it("no Sword leads to Marnie", async () => {
    const p = page({ bag: [] });
    expect(await screen.findByText("You need a sword. Marnie Trinkett gives your first one free.")).toBeInTheDocument();
    expect(await delve()).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "Visit Marnie" }));
    expect(p.onGo).toHaveBeenCalledWith("marnie");
  });

  it("none in use leads to Your tools", async () => {
    page({ tools: [{ id: null, itemId: "sword", usesLeft: 100, count: 1, inUse: false }] });
    await userEvent.click(await screen.findByRole("button", { name: "Your tools" }));
    expect(screen.getByRole("dialog", { name: "Your tools" })).toBeInTheDocument();
  });
});

describe("BATTLEUI-1, BATTLEUI-3, BATTLEUI-5: the fight", () => {
  it("shows the monster, and the stage a win opened", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) =>
        url === "/api/v1/me/inventory"
          ? Response.json({ items: [{ itemId: "sword", quantity: 1 }] })
          : Response.json({ battle: { ...fight(5, 20), enemyHp: 0, turn: 1, status: "won" }, opened: 6, events: [{ type: "you_hit", amount: 5 }, { type: "won", drop: "bone" }], stats: stats(90) }),
      ),
    );
    render(<BattleScreen battle={fight(5, 20)} player={{ userName: "Wren", iconId: "fox", stats: stats() }} onStats={() => {}} onDone={() => {}} onOffline={() => {}} />);
    expect(screen.getByTestId("battle-fighters")).toHaveTextContent("Rattlebones");
    await userEvent.click(await screen.findByRole("button", { name: "Attack 60 energy" }));
    expect(await screen.findByTestId("battle-end")).toHaveTextContent("Stage 06 is open!");
    expect(known("delving")).toEqual({ deepest: 6 });
  });

  it("COMBAT-12: too tired to attack, says so, and Run and Item still work", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ items: [{ itemId: "sword", quantity: 1 }] })));
    render(<BattleScreen battle={fight(1, 6)} player={{ userName: "Wren", iconId: "fox", stats: stats(5) }} onStats={() => {}} onDone={() => {}} onOffline={() => {}} />);
    await waitFor(() => expect(screen.getByRole("button", { name: /^Attack/ })).toBeDisabled());
    expect(screen.getByRole("button", { name: /^Attack/ })).toHaveAccessibleDescription("Too tired to attack. You need 60 energy. Eat something, or run.");
    for (const name of ["Item", "Run"]) expect(screen.getByRole("button", { name })).toBeEnabled();
  });
});

describe("DELVEUI-1, SKILL-15: in the game", () => {
  it("is after Foraging, opens the dungeon, and Continue comes back to it; Profile shows no chances", async () => {
    let battle: Battle | null = null;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        const at = url.replace("/api/v1", "");
        if (at === "/me") return Response.json({ signedIn: true });
        if (at === "/me/character") return Response.json({ character: { userName: "Wren", iconId: "fox", stats: stats(), date: dateFromDayCount(0) } });
        if (at === "/me/farm") return Response.json({ farm: { name: "Wren Farm", iconId: "cottage" } });
        if (at === "/health") return Response.json({ ok: true, db: true });
        if (at === "/me/inventory") return Response.json({ items: [{ itemId: "sword", quantity: 1 }] });
        if (at === "/me/skills") return Response.json({ skills: ["mining", "combat"].map((skill) => ({ skill, level: 1, xp: 0, xpToNext: 10, chance: 60 })) });
        if (at === "/me/delving") return Response.json({ deepest: 1 });
        if (at === "/me/battle") return Response.json({ battle });
        if (at === "/me/delving/fights") return Response.json({ battle: (battle = fight(1, 6)), events: ROLL, stats: stats(99) }, { status: 201 });
        if (at === "/me/battle/turns") return Response.json({ battle: { ...battle!, turn: 1, status: "fled" }, events: [{ type: "escaped" }], stats: stats() });
        throw new Error(`unexpected ${url}`);
      }),
    );
    setOn("beta", true); // MISC-18
    render(<App />);
    await screen.findByRole("heading", { name: "Todos" });
    await openPlace("Delving");
    const bar = () => within(screen.getByRole("banner"));
    expect(bar().getByRole("heading", { name: "Mosslantern Depths" })).toBeInTheDocument();
    const picture = () => screen.getByTestId("location-banner").querySelector("img");
    expect(picture()).toHaveAttribute("src", "/farm/delving-banner.webp");
    await waitFor(async () => expect(await delve()).toBeEnabled());
    await userEvent.click(await delve());
    // BATTLEUI-1: the same banner and name.
    await screen.findByTestId("battle-fighters");
    expect(bar().getByRole("heading", { name: "Mosslantern Depths" })).toBeInTheDocument();
    expect(picture()).toHaveAttribute("src", "/farm/delving-banner.webp");
    expect(screen.getByTestId("launcher-picture")).toHaveAttribute("src", "/icons/menu-delving.png"); // SHELL-4
    expect(screen.getByTestId("battle-history")).toHaveTextContent("You rolled 14, Rattlebones rolled 9. You go first!");
    await userEvent.click(await screen.findByRole("button", { name: "Run" }));
    await userEvent.click(await screen.findByRole("button", { name: "Continue" }));
    expect(bar().getByRole("heading", { name: "Mosslantern Depths" })).toBeInTheDocument();
    await openPlace("Profile");
    expect(screen.getByTestId("skill-mining")).not.toHaveTextContent("%");
    expect(screen.getByTestId("skill-combat")).not.toHaveTextContent("%");
  });
});
