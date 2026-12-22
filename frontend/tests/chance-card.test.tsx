import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { peachies } from "@shared/money";
import { itemName, nameFor } from "@shared/items";
import { tunnelFor } from "@shared/tunnels";
import type { RealMonth, StageView } from "@shared/types";
import { miningAt } from "../src/activities";
import ActivityScreen from "../src/components/ActivityScreen";
import Toasts from "../src/components/Toasts";
import { buyerOf } from "../src/itemInfo";

// Covers docs/ux/action-screens.md ACT-4, ACT-13 and ACT-14, and docs/design/items.md ITEM-6.

const STATS = { energy: { current: 100, max: 100 }, health: { current: 10, max: 10 } };
const at = (world: number, stage: number): StageView => ({ skill: "mining", world, stage, catches: 5, needed: 10 });

function mine({ level = 5, stage = at(1, 3), month = 12 as RealMonth, tool = "diamond-pickaxe", finds = [{ itemId: "stone", quantity: 1 }] as { itemId: string; quantity: number }[], onToast = vi.fn() } = {}) {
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
      activity={miningAt(tunnelFor("fumble"))}
      stats={STATS}
      skill={{ skill: "mining", level, xp: 1, xpToNext: 50, chance: 49 + level }}
      stage={stage}
      month={month}
      onToast={onToast}
      onStats={() => {}}
      onRefresh={() => {}}
      onOffline={() => {}}
    />,
  );
  return onToast;
}
const swing = () => screen.getByRole("button", { name: /Swing your pickaxe/ });
const why = () => within(screen.getByRole("list", { name: "Why" })).getAllByRole("listitem").map((li) => li.textContent);
const card = () => within(screen.getByRole("list", { name: "Finds" })).getAllByRole("listitem").map((li) => li.textContent);

describe("ACT-13: why the chance is what it is", () => {
  it("the base, the level, the tool and the stage add up to the button's chance", async () => {
    mine();
    await waitFor(() => expect(why()).toEqual(["Everyone starts with49%", "Mining Lv 5+5%", "Diamond Pickaxe+20%", "Stage 1-3−4%"]));
    expect(swing()).toHaveTextContent("70% chance");
  });

  it("this month's blessing, in the button too; a Wooden tool and stage 1-1 add no line", async () => {
    mine({ month: 5, tool: "pickaxe", stage: at(1, 1), level: 1 });
    await waitFor(() => expect(swing()).toBeEnabled());
    expect(why()).toEqual(["Everyone starts with49%", "Mining Lv 1+1%", "Blessing of May+10%"]);
    expect(swing()).toHaveTextContent("60% chance");
  });

  it("says when a limit holds it", async () => {
    mine({ tool: "pickaxe", stage: at(4, 1), level: 1 });
    await waitFor(() => expect(why().at(-1)).toBe("It never goes below 5%."));
    expect(swing()).toHaveTextContent("5% chance");
  });
});

describe("ACT-14: what a hit can bring", () => {
  it("every find with its odds, and where the locked ones open; no dice", () => {
    mine({ stage: at(2, 1) });
    expect(card()).toEqual(["StoneEvery time", "Coal50%", "Iron Ore33%", "Gold OreFrom stage 3-1", "Uncut AmberleafFrom stage 3-1", "Uncut DiamondFrom stage 3-5"]);
    expect(screen.getByTestId("chance-card").textContent).not.toMatch(/\bd\d+\b|dice/i);
  });

  it("TIME-8: July's jewel is 20%", () => {
    mine({ stage: at(3, 5), month: 7 });
    expect(card()).toEqual(["StoneEvery time", "Coal50%", "Iron Ore33%", "Gold Ore17%", "Uncut Amberleaf20%", "Uncut Diamond5%"]);
  });
});

describe("ACT-4: a hit that brings several things", () => {
  it("one toast for them all, marked in the card, read aloud, and all in the bag", async () => {
    const onToast = mine({ stage: at(2, 1), finds: [{ itemId: "stone", quantity: 3 }, { itemId: "coal", quantity: 1 }, { itemId: "iron-ore", quantity: 1 }] });
    await waitFor(() => expect(swing()).toBeEnabled());
    await userEvent.click(swing());
    expect(await screen.findByTestId("latest-find")).toHaveTextContent("You found 3 Stone, 1 Coal and 1 Iron Ore!");
    expect(onToast).toHaveBeenCalledTimes(1);
    expect(onToast).toHaveBeenCalledWith({
      text: "3 Stone, 1 Coal and 1 Iron Ore",
      finds: [{ icon: "/icons/item-stone.png", count: "×3" }, { icon: "/icons/item-coal.png", count: "×1" }, { icon: "/icons/item-iron-ore.png", count: "×1" }],
    });
    expect(card().slice(0, 3)).toEqual(["StoneEvery time · got 3", "Coal50% · got 1", "Iron Ore33% · got 1"]);
    expect(screen.getByTestId("carry")).toHaveTextContent("In your bag: 5 stone, ores and jewels");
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
    expect((["uncut-amberleaf", "uncut-diamond", "coal", "iron-ore", "gold-ore"] as const).map(buyerOf)).toEqual(["rocky", "rocky", "rocky", "rocky", "rocky"]);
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
    const metal = /Gold (?:Ore|Ingot|tools|Fishing pole|Pickaxe|Axe|Sword|Watering can|Milk pail|Community Medal|are the user's)|gold: "Gold"|a Gold, Silver or Bronze medal/g;
    const left = files.flatMap((f) => readFileSync(f, "utf8").split("\n").filter((l) => /\bGold\b/.test(l.replace(metal, ""))));
    expect(left).toEqual([]);
  });
});
