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

// Covers docs/ux/action-screens.md ACT-2 and ACT-4, and docs/design/items.md ITEM-6.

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

describe("ACT-2: the chance in the button", () => {
  it("the skill, the tool and the stage, added up", async () => {
    mine();
    await waitFor(() => expect(swing()).toHaveTextContent("83% chance")); // 54 + 5 + 25 − 1
  });

  it("this month's blessing too", async () => {
    mine({ month: 5, tool: "pickaxe", stage: at(1, 1), level: 1 });
    await waitFor(() => expect(swing()).toBeEnabled());
    expect(swing()).toHaveTextContent("65% chance");
  });

  it("never below the lowest there is", async () => {
    mine({ tool: "pickaxe", stage: at(13, 1), level: 1 });
    await waitFor(() => expect(swing()).toBeEnabled());
    expect(swing()).toHaveTextContent("5% chance");
  });

  it("LIBUI-7: how it adds up is in the library: its icon is on the skill line, and there's no list of chances", async () => {
    mine({ stage: at(3, 1) });
    expect(within(screen.getByTestId("skill-line")).getByRole("button", { name: "Library: how mining works" })).toHaveAttribute("data-library", "how:mining");
    expect(screen.queryByTestId("chance-card")).not.toBeInTheDocument();
    expect(screen.queryByText("Coal")).not.toBeInTheDocument();
  });
});

describe("ACT-4: a hit that brings several things", () => {
  it("one message for them all, not one each, read aloud, and all in the bag", async () => {
    mine({ stage: at(3, 1), finds: [{ itemId: "stone", quantity: 3 }, { itemId: "coal", quantity: 1 }, { itemId: "iron-ore", quantity: 1 }] });
    await waitFor(() => expect(swing()).toBeEnabled());
    await userEvent.click(swing());
    await waitFor(() => expect(screen.getByTestId("latest-find")).toHaveTextContent(/^(Clink!|Something glints!|Nice swing!) You found 3 Stone, Coal and Iron Ore!$/));
    expect(screen.getByTestId("latest-find").querySelectorAll("img")).toHaveLength(3);
    expect(screen.queryByTestId("toast")).not.toBeInTheDocument();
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
