import { balance } from "@shared/balance";
import { BOSSES } from "@shared/bosses";
import type { Battle, StageView } from "@shared/types";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { stageAt } from "@shared/stages";
import { TUNNEL } from "@shared/tunnels";
import App from "../src/App";
import { miningAt } from "../src/activities";
import ActivityScreen from "../src/components/ActivityScreen";
import { eventText } from "../src/components/BattleScreen";
import { categoryOf, originOf } from "../src/itemInfo";
import { forgetKnown, known } from "../src/known";
import { BOOKS } from "../src/library";
import { setMyTools } from "../src/myTools";
import { asksForEnergy } from "./helpers/energy";
import { openPlace } from "./helpers/nav";

// Covers docs/design/mine-bosses.md in the browser: ACT-16, and the battle screen's part.

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));

beforeEach(() => {
  forgetKnown();
  setMyTools(null);
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: q.includes("reduce"), media: q, addEventListener() {}, removeEventListener() {} }));
});
afterEach(() => vi.unstubAllGlobals());

const stats = (energy = 100, health = 10) => ({ energy: { current: energy, max: 100 }, health: { current: health, max: 10 } });
const view = (stage: number, catches: number, bossWaiting?: true): StageView => ({ skill: "mining", ...stageAt(stage), catches, needed: 10, ...(bossWaiting ? { bossWaiting } : {}) });
const fight = (extra: Partial<Battle> = {}): Battle => ({ id: "b1", enemy: "hissy-fitz", placeId: "pebblepick-tunnel", enemyHp: 15, enemyHpMax: 15, turn: 0, status: "active", ...extra });
const ROLL = [{ type: "initiative", you: 14, enemy: 9, first: "you" }];

function page({ stage = view(10, 10, true), bag = ["pickaxe", "sword"], energy = 100, refuse = false, down = false, tools = undefined as unknown } = {}) {
  const posts: unknown[] = [];
  const swings = vi.fn();
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      if (url === "/api/v1/me/inventory") return Response.json({ items: bag.map((itemId) => ({ itemId, quantity: 1 })), tools });
      if (url === "/api/v1/me/mining/swings") {
        swings();
        return Response.json({ roll: 90, find: { itemId: "stone", quantity: 1 }, finds: [{ itemId: "stone", quantity: 1 }], stats: stats(90) });
      }
      if (url === "/api/v1/me/mining/bosses/fights") {
        posts.push(JSON.parse(String(init!.body)));
        if (down) return new Response("", { status: 500 });
        return refuse ? Response.json({ error: { code: "in_battle", message: "You're in a battle! Finish it first." } }, { status: 409 }) : Response.json({ battle: fight(), events: ROLL, stats: stats(99) }, { status: 201 });
      }
      throw new Error(`unexpected ${url}`);
    }),
  );
  const spies = { onStats: vi.fn(), onBattle: vi.fn(), onGo: vi.fn(), onOffline: vi.fn(), onRefresh: vi.fn() };
  let setStage: (s: StageView) => void;
  function Page() {
    const [pick, setPick] = useState<number | undefined>();
    const [now, set] = useState(stage);
    setStage = set;
    return <ActivityScreen activity={miningAt(TUNNEL)} stats={stats(energy)} skill={{ skill: "mining", level: 6, xp: 5, xpToNext: 60, chance: 60 }} stage={now} pick={pick} onPick={setPick} {...spies} />;
  }
  render(<Page />);
  return { posts, swings, setStage: (s: StageView) => setStage(s), ...spies };
}
const card = () => screen.findByRole("region", { name: "Boss" });
const button = () => screen.findByRole("button", { name: /^Fight/ });

describe("ACT-16: the boss on the tunnel's page", () => {
  it("in the way: who it is, how strong, what it drops, and Fight", async () => {
    const p = page();
    expect(await card()).toHaveTextContent("Hissy FitzBlocks the way to stage 1115 health · Initiative 2Offense 5 · Defense 0Drops: Shed Snakeskin");
    expect(await card()).toHaveTextContent("Not ready? Go back a stage and keep mining.");
    expect(screen.getByTestId("stage-line")).toHaveTextContent("Stage 10Boss");
    // BOSS-2: nothing to mine with here, until a stage back.
    for (const name of [/Swing your pickaxe/, "Auto"]) expect(screen.queryByRole("button", { name })).not.toBeInTheDocument();
    for (const id of ["chance-card", "skill-line", "latest-find"]) expect(screen.queryByTestId(id)).not.toBeInTheDocument();
    await waitFor(async () => expect(await button()).toBeEnabled());
    expect(await button()).toHaveTextContent("1 energy, then 10 an attack");
    await userEvent.click(await button());
    await waitFor(() => expect(p.onBattle).toHaveBeenCalledWith(fight(), ROLL));
    expect(p.onStats).toHaveBeenCalledWith(stats(99));
    expect(p.posts).toEqual([{ boss: "hissy-fitz" }]);
  });

  it("back on a cleared stage it's a rematch; stages without a boss, and other activities, have no card", async () => {
    page({ stage: view(21, 0) });
    await screen.findByTestId("stage-line");
    expect(screen.queryByRole("region", { name: "Boss" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Back a stage" }));
    expect(await card()).toHaveTextContent("Rusty HingesReady for a rematch");
    expect(await card()).not.toHaveTextContent("Not ready?");
    expect(screen.queryByRole("button", { name: /Swing your pickaxe/ })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Back a stage" }));
    expect(screen.getByRole("button", { name: /Swing your pickaxe/ })).toBeInTheDocument();
  });

  it("a refusal is said, no connection goes offline", async () => {
    const p = page({ refuse: true });
    await waitFor(async () => expect(await button()).toBeEnabled());
    await userEvent.click(await button());
    expect(await screen.findByText("You're in a battle! Finish it first.")).toBeInTheDocument();
    expect(p.onRefresh).toHaveBeenCalled();
  });
  it("no connection", async () => {
    const p = page({ down: true });
    await waitFor(async () => expect(await button()).toBeEnabled());
    await userEvent.click(await button());
    await waitFor(() => expect(p.onOffline).toHaveBeenCalled());
  });

  it("too little energy opens the pop-up; no Sword leads to Marnie; none in use to your swords", async () => {
    const p = page({ energy: 10 });
    await asksForEnergy(await button(), 11);
    expect(p.posts).toEqual([]);
  });
  it("no Sword", async () => {
    const p = page({ bag: ["pickaxe"] });
    expect(await screen.findByRole("button", { name: "Visit Marnie" })).toBeInTheDocument();
    expect(await button()).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "Visit Marnie" }));
    expect(p.onGo).toHaveBeenCalledWith("marnie");
  });
  it("none in use", async () => {
    page({ tools: [{ id: null, itemId: "sword", usesLeft: 100, count: 1, inUse: false }, { id: null, itemId: "pickaxe", usesLeft: 100, count: 1, inUse: true }] });
    await userEvent.click(await screen.findByRole("button", { name: "Your swords" }));
    expect(screen.getByRole("dialog", { name: "Your tools" })).toBeInTheDocument();
  });

  it("ACT-15: the find that leads there stops Auto, and stays to be read", async () => {
    const p = page({ stage: view(9, 9) });
    const auto = await screen.findByRole("button", { name: "Auto" });
    await waitFor(() => expect(auto).toBeEnabled());
    await userEvent.click(auto);
    await waitFor(() => expect(p.swings).toHaveBeenCalledTimes(1));
    p.setStage(view(10, 10, true));
    expect(await card()).toHaveTextContent("Hissy Fitz");
    expect(screen.getByTestId("latest-find")).toHaveTextContent("You found Stone!");
    await userEvent.click(screen.getByRole("button", { name: "Back a stage" }));
    expect(screen.getByRole("button", { name: "Auto" })).toHaveAttribute("aria-pressed", "false");
    expect(p.swings).toHaveBeenCalledTimes(1);
  });
});

describe("BATTLEUI-1, BATTLEUI-5: fighting it, in the whole game", () => {
  it("in the mine, with its banner and tile; the win opens the next stage there, and Continue goes back", async () => {
    let mine = view(10, 10, true);
    let started = false;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url === "/api/v1/me") return Response.json({ signedIn: true });
        if (url === "/api/v1/me/character") return Response.json({ character: { userName: "Wren", iconId: "fox", stats: stats(), date: { dayCount: 0, year: 1, month: "sprong", day: 1 } } });
        if (url === "/api/v1/me/farm") return Response.json({ farm: { name: "Bramble Farm", iconId: "cottage" } });
        if (url === "/api/v1/health") return Response.json({ ok: true, db: true });
        if (url === "/api/v1/me/inventory") return Response.json({ items: [{ itemId: "pickaxe", quantity: 1 }, { itemId: "sword", quantity: 1 }] });
        if (url === "/api/v1/me/stages") return Response.json({ stages: [mine] });
        if (url === "/api/v1/me/battle") return Response.json({ battle: null });
        if (url === "/api/v1/me/mining/bosses/fights" && init?.method === "POST") {
          started = true;
          return Response.json({ battle: fight(), events: ROLL, stats: stats(99) }, { status: 201 });
        }
        if (url === "/api/v1/me/battle/turns") {
          mine = view(11, 0);
          return Response.json({ battle: fight({ enemyHp: 0, turn: 1, status: "won" }), opened: 11, stage: { ...mine, movedUp: false }, events: [{ type: "you_hit", amount: 15 }, { type: "won", drop: "shed-snakeskin" }], stats: stats(89), items: [{ itemId: "sword", quantity: 1 }, { itemId: "pickaxe", quantity: 1 }, { itemId: "shed-snakeskin", quantity: 1 }] });
        }
        throw new Error(`unexpected ${url}`);
      }),
    );
    render(<App />);
    await screen.findByRole("heading", { name: "Todos" });
    await openPlace("Mining");
    await waitFor(async () => expect(await button()).toBeEnabled());
    await userEvent.click(await button());
    expect(started).toBe(true);
    expect(await screen.findByRole("heading", { name: "Pebblepick Tunnel" })).toBeInTheDocument();
    expect(await screen.findByTestId("battle-fighters")).toHaveTextContent("Hissy Fitz");
    expect(screen.getByTestId("enemy")).toHaveAttribute("src", "/icons/enemy-hissy-fitz-1.png");
    expect(screen.getByTestId("location-banner").querySelector("img")).toHaveAttribute("src", "/farm/mining-banner.webp");
    await userEvent.click(await screen.findByRole("button", { name: /^Attack/ }));
    const end = await screen.findByTestId("battle-end");
    expect(end).toHaveTextContent("Stage 11 is open!");
    expect(end.querySelector("img")).toHaveAttribute("src", "/icons/item-shed-snakeskin.png");
    expect(known("delving")).toBeFalsy();
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(await screen.findByTestId("stage-line")).toHaveTextContent("Stage 11");
  });
});

describe("BATTLEUI-2: what a win says", () => {
  it("a Shed Snakeskin, an Iron Heart", () => {
    expect(eventText({ type: "won", drop: "shed-snakeskin" }, "hissy-fitz")).toBe("You won! You found a Shed Snakeskin.");
    expect(eventText({ type: "won", drop: "iron-heart" }, "rusty-hinges")).toBe("You won! You found an Iron Heart.");
  });
});

describe("LIB-3, BAG-4: what the game says about them", () => {
  it("the library lists all eight, and each item says where it's from", () => {
    const lines = BOOKS.flatMap((b) => b.sections).find((s) => s.title === "The mine's bosses")!.lines;
    expect(lines).toContain("Stage 10: Hissy Fitz, 15 health. Snake Snap (3 to 6 damage), Stony Stare (3 to 10 damage, recharges on a d6). Drops Shed Snakeskin, which Marnie buys for 100 Peachies.");
    for (const b of BOSSES) {
      expect(lines.some((l) => l.startsWith(`Stage ${balance.bosses[b.id].stage}: ${b.name}`))).toBe(true);
      expect([categoryOf(b.drop), originOf(b.drop)]).toEqual(["keepsakes", `From ${b.name}, on stage ${balance.bosses[b.id].stage} of Pebblepick Tunnel`]);
    }
  });
});
