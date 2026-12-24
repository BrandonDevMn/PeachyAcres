import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { peachies } from "@shared/money";
import { itemName, nameFor } from "@shared/items";
import { TUNNEL } from "@shared/tunnels";
import type { RealMonth, StageView } from "@shared/types";
import { miningAt } from "../src/activities";
import ActivityScreen from "../src/components/ActivityScreen";
import Toasts from "../src/components/Toasts";
import { buyerOf } from "../src/itemInfo";

// Covers docs/ux/action-screens.md ACT-4, ACT-13 and ACT-14, and docs/design/items.md ITEM-6.

const STATS = { energy: { current: 100, max: 100 }, health: { current: 10, max: 10 } };
const at = (world: number, stage: number): StageView => ({ skill: "mining", world, stage, catches: 5, needed: 10 });

function mine({ level = 5, stage = at(1, 3), month = 12 as RealMonth, tool = "diamond-pickaxe", finds = [{ itemId: "stone", quantity: 1 }] as { itemId: string; quantity: number }[] } = {}) {
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: q.includes("reduce"), media: q, addEventListener() {}, removeEventListener() {} }));
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      if (url === "/api/v1/me/inventory") return Response.json({ items: [{ itemId: tool, quantity: 1 }] });
      if (url === "/api/v1/me/mining/swings") return Response.json({ roll: finds.length ? 90 : 1, d10: null, d6: null, find: finds[0] ?? null, finds, stats: STATS });
      throw new Error(`unexpected ${url}`);
    }),
  );
  render(
    <ActivityScreen
      activity={miningAt(TUNNEL)}
      stats={STATS}
      skill={{ skill: "mining", level, xp: 1, xpToNext: 50, chance: 59 + level }}
      stage={stage}
      month={month}
      onStats={() => {}}
      onRefresh={() => {}}
      onOffline={() => {}}
    />,
  );
}
const swing = () => screen.getByRole("button", { name: /Swing your pickaxe/ });
const why = () => within(screen.getByRole("list", { name: "Why" })).getAllByRole("listitem").map((li) => li.textContent);
const card = () => within(screen.getByRole("list", { name: "Finds" })).getAllByRole("listitem").map((li) => li.textContent);

describe("ACT-13: why the chance is what it is", () => {
  it("the base, the level, the tool and the stage add up to the button's chance", async () => {
    mine();
    await waitFor(() => expect(why()).toEqual(["Everyone starts with54%", "Mining Lv 5+5%", "Diamond Pickaxe+25%", "Stage 03−1%"]));
    expect(swing()).toHaveTextContent("83% chance");
  });

  it("this month's blessing, in the button too; a Wooden tool and stage 01 add no line", async () => {
    mine({ month: 5, tool: "pickaxe", stage: at(1, 1), level: 1 });
    await waitFor(() => expect(swing()).toBeEnabled());
    expect(why()).toEqual(["Everyone starts with54%", "Mining Lv 1+1%", "Blessing of May+10%"]);
    expect(swing()).toHaveTextContent("65% chance");
  });

  it("says when a limit holds it", async () => {
    mine({ tool: "pickaxe", stage: at(13, 1), level: 1 });
    await waitFor(() => expect(why().at(-1)).toBe("It never goes below 5%."));
    expect(swing()).toHaveTextContent("5% chance");
  });
});

describe("ACT-14: what a hit can bring", () => {
  it("every find with its odds, and where the locked ones open; no dice", () => {
    mine({ stage: at(3, 1) });
    expect(card()).toEqual(["StoneEvery time", "Coal33%", "Copper Ore20%", "Sand14%", "Iron Ore11%", "Gold OreFrom stage 31", "Uncut DiamondFrom stage 41", "Darksteel OreFrom stage 51", "Mythreal OreFrom stage 61", "Adamantine OreFrom stage 71", "Necronium OreFrom stage 81"]);
    expect(screen.getByTestId("chance-card").textContent).not.toMatch(/\bd\d+\b|dice/i);
  });
});

describe("ACT-4: a hit that brings several things", () => {
  it("one message for them all, not one each, marked in the card, read aloud, and all in the bag", async () => {
    mine({ stage: at(3, 1), finds: [{ itemId: "stone", quantity: 3 }, { itemId: "coal", quantity: 1 }, { itemId: "iron-ore", quantity: 1 }] });
    await waitFor(() => expect(swing()).toBeEnabled());
    await userEvent.click(swing());
    await waitFor(() => expect(screen.getByTestId("latest-find")).toHaveTextContent(/^(Clink!|Something glints!|Nice swing!) You found 3 Stone, Coal and Iron Ore!$/));
    expect(screen.getByTestId("latest-find").querySelectorAll("img")).toHaveLength(3);
    expect(screen.queryByTestId("toast")).not.toBeInTheDocument();
    expect(card().filter((l) => l!.includes("got"))).toEqual(["StoneEvery time · got 3", "Coal33% · got 1", "Iron Ore11% · got 1"]);
    expect(screen.getByTestId("carry")).toHaveTextContent("In your bag: 5 stone, ores and jewels");
  });

  it("more than three are pictures on screen, and every name for VoiceOver; the same words never twice running", async () => {
    const five = ["stone", "coal", "copper-ore", "sand", "iron-ore"].map((itemId) => ({ itemId, quantity: 1 }));
    mine({ stage: at(3, 1), finds: five });
    await waitFor(() => expect(swing()).toBeEnabled());
    const box = screen.getByTestId("latest-find");
    let last = "";
    for (let go = 0; go < 4; go += 1) {
      await userEvent.click(swing());
      await waitFor(() => expect(swing()).toBeEnabled());
      const said = box.querySelector(".sr-only")!.textContent!;
      expect(said).toContain("You found Stone, Coal, Copper Ore, Sand and Iron Ore!");
      expect(said).not.toBe(last);
      last = said;
    }
    expect(box.querySelector("[aria-hidden]")).toHaveTextContent(/! Look at all this!$/);
    expect(box.querySelectorAll("img")).toHaveLength(5);
  });

  it("the toast shows each picture with how many", () => {
    render(<Toasts toast={{ id: 1, text: "1 Stone and 1 Coal", finds: [{ icon: "/icons/item-stone.png", count: "×1" }, { icon: "/icons/item-coal.png", count: "×1" }] }} onDone={() => {}} />);
    expect(screen.getByTestId("toast").querySelectorAll("img")).toHaveLength(2);
    expect(screen.getByText("1 Stone and 1 Coal")).toHaveClass("sr-only");
  });
});

describe("GATHER-11, TOWN-2: cut jewels", () => {
  it("have no buyer; uncut ones go to Rocky", () => {
    expect((["amberleaf", "bloomstone", "sunburst-ruby", "frost-sapphire"] as const).map(buyerOf)).toEqual([null, null, null, null]);
    expect((["uncut-amberleaf", "uncut-diamond", "coal", "iron-ore", "necronium-ore", "sand", "copper-ingot", "glass", "diamond"] as const).map(buyerOf)).toEqual(["rocky", "rocky", "rocky", "rocky", "rocky", null, null, null, null]);
  });
});

describe("ITEM-6: money is Peachies", () => {
  it("one is a Peachy", () => {
    expect([0, 1, 2, 1000].map(peachies)).toEqual(["0 Peachies", "1 Peachy", "2 Peachies", "1,000 Peachies"]);
    expect([itemName("gold"), nameFor("gold", 1), nameFor("gold", 2), nameFor("stone", 1)]).toEqual(["Peachies", "Peachy", "Peachies", "Stone"]);
  });

  it("no screen or message calls it Gold: what's left is ore, tools and medals", () => {
    const root = path.resolve(import.meta.dirname, "../..");
    const files = ["frontend/src", "backend/src"].flatMap((dir) =>
      readdirSync(path.join(root, dir), { recursive: true }).map(String).filter((f) => /\.tsx?$/.test(f)).map((f) => path.join(root, dir, f)),
    );
    const metal = /Gold (?:Ore|Ingot|Armor|tools|Fishing pole|Pickaxe|Axe|Sword|Watering can|Milk pail|Community Medal|are the user's)|gold: "Gold"|a Gold, Silver or Bronze medal/g;
    const left = files.flatMap((f) => readFileSync(f, "utf8").split("\n").filter((l) => /\bGold\b/.test(l.replace(metal, ""))));
    expect(left).toEqual([]);
  });
});
