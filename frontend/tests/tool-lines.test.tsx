import { bestTool, ownedTools, toolsOf } from "@shared/tools";
import type { InventoryItem } from "@shared/items";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { DogsScreen } from "../src/components/DogScreens";
import { waterCost } from "../src/components/FieldScreen";
import ActivityScreen from "../src/components/ActivityScreen";
import { miningAt } from "../src/activities";
import { toolLine } from "../src/itemInfo";
import { tunnelFor } from "@shared/tunnels";
import { fakeKennels } from "./helpers/fakeKennels";

// Covers the tool tiers on screen: docs/ux/town-screens.md, dogs.md, farm.md and design/skills.md.

const items = (...ids: string[]) => ids.map((itemId) => ({ itemId, quantity: 1 })) as InventoryItem[];
const STATS = { energy: { current: 100, max: 100 }, health: { current: 10, max: 10 } };

describe("TOWNUI-4: what each tool does, in its shop", () => {
  it("Wooden and Diamond of each kind", () => {
    const lines = (["pickaxe", "watering-can", "sword", "milk-pail"] as const).map((k) => [toolLine(toolsOf(k)[0]!), toolLine(toolsOf(k)[4]!)]);
    expect(lines).toEqual([
      ["10 energy, finds 1, lasts 100 uses", "6 energy, finds 1 to 5, +20% chance, lasts 300 uses"],
      ["5 energy a crop, lasts 100 uses", "1 energy a crop, +20% abundant harvests, lasts 300 uses"],
      ["Hits for 2 to 5, lasts 100 uses", "Hits for 6 to 9, +20% to run away, lasts 300 uses"],
      ["For milk, eggs and dog adventures, lasts 100 uses", "+20% milk, eggs and dog finds, lasts 300 uses"],
    ]);
  });
});

describe("FARM-11: the cost on the field is the can's in use", () => {
  it("5 with a Wooden one or an unknown Bag, 2 with a Gold one", () => {
    expect([waterCost(null), waterCost(ownedTools(items("watering-can"))), waterCost(ownedTools(items("watering-can", "gold-watering-can")))]).toEqual([5, 5, 2]);
    expect(bestTool("watering-can", [])).toBeNull();
  });
});

describe("ACT-2, SKILL-10: the chance on an action screen counts the tool", () => {
  it.each([[["pickaxe"], "10 energy · 60% chance"], [["pickaxe", "diamond-pickaxe"], "6 energy · 80% chance"]])("%s: %s", (owned, shown) => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ items: items(...owned) })));
    render(<ActivityScreen activity={miningAt(tunnelFor("sprong"))} stats={STATS} items={items(...owned)} skill={{ skill: "mining", level: 1, xp: 0, xpToNext: 10, chance: 50 }} onStats={() => {}} onRefresh={() => {}} onOffline={() => {}} />);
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
    expect(await screen.findByRole("button", { name: "Send all · 1 dogs · 5 energy" })).toBeInTheDocument();
  });
});
