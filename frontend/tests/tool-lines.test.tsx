import { bestTool, ownedTools, toolInfo, toolsOf } from "@shared/tools";
import type { InventoryItem } from "@shared/items";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { DogsScreen } from "../src/components/DogScreens";
import { canCost } from "../src/components/FieldScreen";
import ActivityScreen from "../src/components/ActivityScreen";
import { miningAt } from "../src/activities";
import { toolLine } from "../src/itemInfo";
import { TUNNEL } from "@shared/tunnels";
import { fakeKennels } from "./helpers/fakeKennels";

// Covers the tool tiers on screen: docs/ux/town-screens.md, dogs.md, farm.md and design/skills.md.

const items = (...ids: string[]) => ids.map((itemId) => ({ itemId, quantity: 1 })) as InventoryItem[];
const STATS = { energy: { current: 1000, max: 1000 }, health: { current: 10, max: 10 } };

describe("TOWNUI-4: what each tool does, in its shop", () => {
  it("Trusty (Stone for armor) and Diamond of each kind, and Necronium", () => {
    const lines = (["pickaxe", "watering-can", "sword", "milk-pail", "armor"] as const).map((k) => [toolLine(toolsOf(k)[0]!), toolLine(toolInfo(`diamond-${k}`)!), toolLine(toolsOf(k).at(-1)!)]);
    expect(lines).toEqual([
      ["60 energy a try, never wears out", "40 energy a try, +25% chance, lasts 350 uses", "20 energy a try, +45% chance, lasts 550 uses"],
      ["6 energy a crop, never wears out", "4 energy a crop, +15% chance of a fruit, lasts 3,500 uses", "2 energy a crop, +27% chance of a fruit, lasts 5,500 uses"],
      ["Hits for 1 to 6, 60 energy an attack, never wears out", "Hits for 6 to 11, +25% to hit, 40 energy an attack, lasts 350 uses", "Hits for 10 to 15, +45% to hit, 20 energy an attack, lasts 550 uses"],
      ["60 energy an animal or dog, never wears out", "40 energy an animal or dog, +15% milk, eggs and dog finds, lasts 350 uses", "20 energy an animal or dog, +27% milk, eggs and dog finds, lasts 550 uses"],
      ["Blocks 2 damage a hit, lasts 150 uses", "Blocks 6 damage a hit, lasts 350 uses", "Blocks 10 damage a hit, lasts 550 uses"],
    ]);
  });
});

describe("FARM-11: the cost on the field is the can's in use", () => {
  it("6 with a Trusty one or an unknown Bag, 5 with a Gold one", () => {
    expect([canCost(null), canCost(ownedTools(items("watering-can"))), canCost(ownedTools(items("watering-can", "gold-watering-can")))]).toEqual([6, 6, 5]);
    expect(bestTool("watering-can", [])).toBeNull();
  });
});

describe("ACT-2, SKILL-10: the chance on an action screen counts the tool", () => {
  it.each([[["pickaxe"], "60 energyNeutral"], [["pickaxe", "diamond-pickaxe"], "40 energyFavorable"]])("%s: %s", (owned, shown) => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ items: items(...owned) })));
    render(<ActivityScreen activity={miningAt(TUNNEL)} stats={STATS} items={items(...owned)} skill={{ skill: "mining", level: 1, xp: 0, xpToNext: 10, chance: 50 }} onStats={() => {}} onRefresh={() => {}} onOffline={() => {}} />);
    expect(screen.getByRole("button", { name: /Swing your pickaxe/ })).toHaveTextContent(shown);
  });
});

describe("DOG-8, DOGUI-2: no Milk pail", () => {
  const dogs = fakeKennels([{ id: "d", name: "Pip", coat: "blenheim", wentToday: false, fed: false, trough: 0 }]);
  const show = (bag: InventoryItem[]) => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json(dogs)));
    render(<DogsScreen stats={STATS} items={bag} onStats={() => {}} onOffline={() => {}} onDaisy={() => {}} />);
  };

  it("says to get one, with a way to Daisy", async () => {
    show([]);
    expect(await screen.findByRole("button", { name: "Send all · Need milk pail" })).toBeDisabled();
    expect(screen.getByText("You need a milk pail. Daisy has one for you in Peachyville.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Visit Daisy" })).toBeInTheDocument();
  });

  it("any tier will do", async () => {
    show(items("iron-milk-pail"));
    expect(await screen.findByRole("button", { name: "Send all · 1 dogs · 50 energy" })).toBeInTheDocument();
  });
});
