import { balance } from "@shared/balance";
import { FISH_BY_RARITY, RARITIES, type Rarity } from "@shared/fish";
import { type ItemId, itemName } from "@shared/items";
import { POND } from "@shared/ponds";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import path from "node:path";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { type ActResult, fishingAt } from "../src/activities";
import ActivityScreen, { AUTO_BIG_CATCH_MS, AUTO_GAP_MS, FLIP_MS, MOTION_MS } from "../src/components/ActivityScreen";
import ChanceCard from "../src/components/ChanceCard";
import { CARD_BACK } from "../src/icons";
import { BOOKS } from "../src/library";
import { RARITY_COLOR, RARITY_NAME, oddsText } from "../src/rarity";

// Covers docs/ux/fishing.md (FISHUI): a catch as a card that turns itself over.

const stats = (energy: number) => ({ energy: { current: energy, max: 100 }, health: { current: 10, max: 10 } });
type Bite = [ItemId, Rarity] | null;

/** A pond where each cast brings the next of these; the last one again after that. */
function pond(bites: Bite[], energy = 100) {
  let left = energy;
  let n = 0;
  const cast = vi.fn(async (): Promise<ActResult> => {
    const bite = bites[Math.min(n++, bites.length - 1)]!;
    left -= 10;
    return { kind: "done", finds: bite ? [{ itemId: bite[0], quantity: 1 }] : [], stats: stats(left), rarity: bite?.[1] };
  });
  function Pond() {
    const [now, setNow] = useState(stats(energy));
    return <ActivityScreen activity={{ ...fishingAt(POND), act: cast }} stats={now} items={[{ itemId: "fishing-pole", quantity: 1 }]} skill={{ skill: "fishing", level: 1, xp: 0, xpToNext: 10, chance: 55 }} month={12} onStats={setNow} onRefresh={() => {}} onOffline={() => {}} onGo={() => {}} onBattle={() => {}} />;
  }
  return { cast, ...render(<Pond />) };
}
const pass = async (ms: number) => {
  for (let t = 0; t < ms; t += 50) await act(() => vi.advanceTimersByTimeAsync(50));
};
const castOnce = async () => {
  await pass(50);
  fireEvent.click(screen.getByRole("button", { name: /Cast your line/ }));
  await pass(MOTION_MS + 100);
};
const card = () => screen.getByTestId("catch-card");
const auto = () => screen.getByRole("button", { name: "Auto" });
const got = () => within(screen.getByRole("list", { name: "Rarities" })).getAllByRole("listitem").filter((li) => li.className.includes("ring-orchard")).map((li) => li.textContent);

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("fetch", vi.fn(async () => Response.json({ items: [{ itemId: "fishing-pole", quantity: 1 }] })));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("FISHUI-2, FISHUI-3, FISHUI-5: a catch lies face down, then turns itself over", () => {
  it("glows in its color and says its rarity, but nothing gives the fish away", async () => {
    pond([["aurora-ray", "mythic"]]);
    await castOnce();
    expect(card()).toHaveAttribute("data-flipped", "false");
    expect(card().querySelector("img")).toHaveAttribute("src", CARD_BACK); // CARDS-3
    expect(card()).toHaveTextContent("MythicSomething's on the line!");
    expect(card().style.getPropertyValue("--rarity")).toBe(RARITY_COLOR.mythic);
    expect(document.body.innerHTML).not.toMatch(/aurora/i);
    expect(got()).toEqual([]);
    expect(screen.getByRole("img", { name: "Mythic catch, face down" })).toBe(card().firstElementChild);
    await pass(FLIP_MS);
    expect(card()).toHaveAttribute("data-flipped", "true");
    expect(card()).toHaveTextContent(/^Mythic(Got one!|Reel it in!|What a catch!) You caught an Aurora Ray!$/);
    expect(card().querySelector('img[src="/icons/item-aurora-ray.png"]')).not.toBeNull();
    expect(got()).toEqual(["Mythic0.04%"]); // FISHUI-6
  });

  it.each(RARITIES)("a %s one needs no tap; the button waits for it, and each catch gets a new card", async (rarity) => {
    const { cast } = pond([[FISH_BY_RARITY[rarity][0]!, rarity], ["trout", "common"], null]);
    await castOnce();
    expect(card()).toHaveAttribute("data-flipped", "false");
    const button = screen.getByRole("button", { name: /Casting/ });
    expect(button).toBeDisabled();
    fireEvent.click(button);
    expect(cast).toHaveBeenCalledTimes(1);
    await pass(FLIP_MS);
    expect(card()).toHaveAttribute("data-flipped", "true");
    await pass(10_000);
    expect(cast).toHaveBeenCalledTimes(1); // Auto is off
    await castOnce();
    expect(card()).toHaveAttribute("data-flipped", "false");
    await pass(FLIP_MS);
    await castOnce();
    expect(screen.queryByTestId("catch-card")).not.toBeInTheDocument(); // a miss
    expect(screen.getByTestId("latest-find").className).toContain("h-36");
  });

  it("with no energy left the last catch still turns over", async () => {
    pond([["trout", "common"]], 10);
    await castOnce();
    await pass(FLIP_MS);
    expect(card()).toHaveTextContent("You caught a Trout!");
  });

  it("the rarer, the wider the glow; six colors and names, all different", async () => {
    expect(new Set(Object.values(RARITY_COLOR)).size).toBe(6);
    expect(RARITIES.map((r) => RARITY_NAME[r])).toEqual(["Common", "Uncommon", "Rare", "Epic", "Legendary", "Mythic"]);
    const glow: number[] = [];
    for (const r of RARITIES) {
      const { unmount } = pond([[FISH_BY_RARITY[r][0]!, r]]);
      await castOnce();
      glow.push(parseInt(card().style.getPropertyValue("--glow"), 10));
      unmount();
    }
    expect(glow).toEqual([...glow].sort((a, b) => a - b));
    expect(new Set(glow).size).toBe(6);
  });
});

describe("FISHUI-4: Auto", () => {
  it.each([["trout", "common"], ["clover-carp", "uncommon"], ["bluebell-betta", "rare"]] as const)("turns a %s (%s) over by itself and goes on", async (fish, rarity) => {
    const { cast } = pond([[fish, rarity]]);
    fireEvent.click(auto());
    await pass(MOTION_MS + 200);
    expect(card()).toHaveAttribute("data-flipped", "false");
    expect(screen.getByRole("button", { name: /Casting/ })).toBeDisabled(); // nothing flickers (ACT-15)
    await pass(FLIP_MS + 100);
    expect(card()).toHaveAttribute("data-flipped", "true");
    expect(cast).toHaveBeenCalledTimes(1);
    await pass(AUTO_GAP_MS + 100);
    expect(cast).toHaveBeenCalledTimes(2);
  });

  it.each([["thunder-pike", "epic"], ["moonlit-sturgeon", "legendary"], ["starfall-dragonfish", "mythic"]] as const)("turns a %s (%s) over too, and leaves it up longer", async (fish, rarity) => {
    const { cast } = pond([[fish, rarity], ["trout", "common"]]);
    fireEvent.click(auto());
    await pass(MOTION_MS + FLIP_MS + 200);
    expect(card()).toHaveAttribute("data-flipped", "true");
    await pass(AUTO_BIG_CATCH_MS - 300);
    expect(cast).toHaveBeenCalledTimes(1); // time to look at it
    await pass(400);
    expect(cast).toHaveBeenCalledTimes(2);
  });

  it("the last of the energy: the fish is seen before Auto stops", async () => {
    pond([["aurora-ray", "mythic"]], 10);
    fireEvent.click(auto());
    await pass(MOTION_MS + FLIP_MS + 200);
    expect(card()).toHaveAttribute("data-flipped", "true");
    await pass(AUTO_BIG_CATCH_MS - 300);
    expect(auto()).toHaveAttribute("aria-pressed", "true");
    await pass(400);
    expect(auto()).toHaveAttribute("aria-pressed", "false");
  });

  it("turning it on with a card face down starts there, not with a new cast", async () => {
    const { cast } = pond([["trout", "common"]]);
    await castOnce();
    fireEvent.click(auto());
    await pass(FLIP_MS + 100);
    expect(card()).toHaveAttribute("data-flipped", "true");
    expect(cast).toHaveBeenCalledTimes(1);
  });
});

describe("FISHUI-1, FISHUI-6: the chance card", () => {
  it("six rarities with their exact odds, no finds and no stage", async () => {
    pond([null]);
    await pass(50);
    const list = within(screen.getByRole("list", { name: "Rarities" })).getAllByRole("listitem").map((li) => li.textContent);
    expect(list).toEqual(["Common50.26%", "Uncommon35%", "Rare13%", "Epic1.5%", "Legendary0.2%", "Mythic0.04%"]);
    expect(list).toEqual(RARITIES.map((r) => `${RARITY_NAME[r]}${balance.fishing.rarityOdds[r]}%`));
    expect(screen.queryByRole("list", { name: "Finds" })).not.toBeInTheDocument();
    expect(screen.queryByTestId("stage-line")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Cast your line/ })).toHaveTextContent("6 energy · 55% chance");
  });

  it.each([["sprong", "Spring"], ["soomer", "Summer"], ["fumble", "Fall"], ["winturr", "Winter"]] as const)("FISHUI-9: which sets are biting in %s", (season, name) => {
    const { rerender } = render(<ChanceCard gather="fishing" level={1} tool={null} season={season} />);
    expect(screen.getByTestId("chance-card")).toHaveTextContent(`Core and ${name} fish are biting.`);
    rerender(<ChanceCard gather="mining" level={1} tool={null} season={season} />);
    expect(screen.getByTestId("chance-card")).not.toHaveTextContent("biting");
  });

  it("LIB-3: the book has them too, and says fishing has no stages", () => {
    const words = BOOKS.find((b) => b.id === "gathering")!.sections.flatMap((s) => s.lines).join(" ");
    for (const r of RARITIES) expect(words).toContain(`${RARITY_NAME[r]} ${oddsText(r)}`);
    expect(words).toContain("Mythic 2,500 Peachies.");
    expect(words).toContain("Winter. Common: Snowflake Minnow, Mitten Chub");
    for (const id of RARITIES.flatMap((r) => FISH_BY_RARITY[r])) expect(words).toContain(itemName(id)); // FISH-6
    expect(words).toContain("Fishing has no stages.");
  });
});

describe("FISHUI-7: Reduce Motion", () => {
  it("no glow pulse, no pop and no turning", () => {
    const css = readFileSync(path.join(import.meta.dirname, "../src/index.css"), "utf8");
    const calm = css.slice(css.indexOf("html.calm {"));
    expect(calm).toMatch(/\.catch-waiting,\s*\.catch-flipped \{\s*animation: none;/);
    expect(calm).toMatch(/\.catch-turn \{\s*transition: none;/);
  });
});
