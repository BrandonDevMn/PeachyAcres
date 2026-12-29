import { balance } from "@shared/balance";
import { chanceOf, findBonus, findsAt, harderBy, ranchingBonus } from "@shared/chance";
import { MONSTER_MOVES, hitChance, monsterStats } from "@shared/combat";
import { RARITIES, rarityOdds } from "@shared/fish";
import type { OwnedTool } from "@shared/tools";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "../src/App";
import MathButton from "../src/components/MathButton";
import { menuIcon } from "../src/icons";
import { forgetKnown } from "../src/known";
import { type Sum, fightMath, gatherMath, plotsMath, ranchMath } from "../src/math";
import { ownInfo } from "../src/myTools";
import { setOn } from "../src/switches";
import { openPlace } from "./helpers/nav";

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));
afterEach(() => vi.unstubAllGlobals());

// Covers docs/ux/math.md. Every expected total is worked out with the code the server rolls with.
const tool = (itemId: string, rune?: string): OwnedTool => ({ itemId, id: itemId, usesLeft: 100, count: 1, inUse: true, ...(rune ? { rune } : {}) }) as OwnedTool;
const lineOf = (sum: Sum, what: RegExp) => sum.lines.find(([w]) => what.test(w))?.[1];

describe("MATH-3, MATH-4: gathering", () => {
  it("a line for each thing that changes the chance, and the server's own total", () => {
    const pickaxe = tool("iron-pickaxe", "luck-1");
    const at = { world: 2, stage: 3 };
    const [chance, finds, each] = gatherMath({ skill: "mining", level: 7, month: 1, at, tools: [pickaxe] });
    expect(chance!.total).toEqual(["Your chance", `${chanceOf(7, ownInfo(pickaxe).bonus + findBonus("mining", 1) - harderBy(at))}%`]);
    expect(chance!.lines.map(([w]) => w).slice(0, 4)).toEqual(["Everyone starts with", "Mining level 7", "Iron Pickaxe", "Luck 1"]);
    expect(lineOf(chance!, /^Stage/)).toBe(`−${harderBy(at)}%`);
    expect(lineOf(chance!, /blessing/)).toBe(findBonus("mining", 1) ? `+${findBonus("mining", 1)}%` : undefined);
    expect(finds!.lines).toHaveLength(findsAt("mining", at).filter((f) => f.open).length);
    expect(lineOf(each!, /^Energy a swing/)).toBe(String(ownInfo(pickaxe).energyPerGo));
  });

  it("Efficiency, Unbreaking, Wisdom and Fortune each show what they change", () => {
    const at = { world: 2, stage: 1 };
    const mine = (rune: string) => gatherMath({ skill: "mining", level: 1, at, tools: [tool("iron-pickaxe", rune)] });
    expect(lineOf(mine("efficiency-1")[2]!, /^Efficiency 1/)).toMatch(/^−\d+$/);
    expect(lineOf(mine("unbreaking-1")[2]!, /^Unbreaking 1/)).toMatch(/uses$/);
    expect(mine("wisdom-1")[2]!.total![0]).toBe("XP a swing, with Wisdom 1");
    expect(mine("fortune-1")[1]!.note).toContain("Fortune 1 moves points from Stone to the others");
    expect(lineOf(mine("fortune-1")[1]!, /^Stone/)).toBe("68% → 63%"); // MATH-4
    expect(lineOf(mine("wisdom-1")[1]!, /^Stone/)).toBe("68%");
  });

  it("fishing has the rarities, before and after Fortune", () => {
    const pole = tool("iron-fishing-pole", "fortune-1");
    const now = rarityOdds(ownInfo(pole).rareTimes);
    const [, odds] = gatherMath({ skill: "fishing", level: 1, tools: [pole] });
    expect(odds!.lines.map(([, much]) => much)).toEqual(RARITIES.map((r) => (now[r] === rarityOdds()[r] ? `${now[r]}%` : `${rarityOdds()[r]}% → ${now[r]}%`)));
    expect(gatherMath({ skill: "fishing", level: 1, tools: [tool("iron-fishing-pole")] })[1]!.note).toContain("The same for everyone");
  });

  it("the most and the least are said, and so is having no tool", () => {
    expect(gatherMath({ skill: "foraging", level: 90, tools: [tool("necronium-axe")] })[0]!.note).toContain(`never goes above ${balance.skills.maxChance}%`);
    const deep = gatherMath({ skill: "mining", level: 1, at: { world: 60, stage: 5 }, tools: null });
    expect(deep[0]!.note).toContain(`never goes below ${balance.stages.lowestChance}%`);
    const none = gatherMath({ skill: "foraging", level: 1, tools: [] });
    expect(none[0]!.note).toContain("in use, so this counts without one");
    expect(none.at(-1)!.note).toMatch(/^You need an? /);
  });
});

describe("MATH-3: the farm", () => {
  it("SKILL-10: a can and a pail add the smaller bonus, and December helps ranching", () => {
    const can = plotsMath({ level: 4, month: 11, tools: [tool("iron-watering-can")] });
    expect(lineOf(can[0]!, /Iron Watering Can/i)).toBe(`+${3 * balance.skills.gentlerBonusPerTier}%`);
    expect(can[0]!.note).toContain("one planted this month starts with");
    for (const where of ["barns", "coops", "dogs"] as const) {
      const [chance] = ranchMath(where, { level: 4, month: 12, tools: [tool("iron-milk-pail")] });
      expect(lineOf(chance!, /December's blessing/)).toBe(`+${balance.blessings.decemberRanchingBonus}%`);
      expect(chance!.total![1]).toBe(`${chanceOf(4, 3 * balance.skills.gentlerBonusPerTier + ranchingBonus(12))}%`);
    }
  });
});

describe("MATH-5: a fight, both sides", () => {
  const [sword, armor] = [tool("iron-sword", "fire-1"), tool("iron-armor", "wisdom-1")];
  it("the chances to hit are the ones the fight rolls against", () => {
    const them = monsterStats("rattlebones", 4);
    const sums = fightMath({ enemy: null, stage: 4, level: 9, tools: [sword, armor] });
    expect(sums.map((s) => s.title)).toEqual(["You hit", "How hard you hit", "The monster hits", "How hard the monster hits", "Who goes first", "Each attack", "Each hit you take"]);
    expect(sums[0]!.total![1]).toBe(`${hitChance(9, ownInfo(sword).attackBonus, them.defense)}%`);
    expect(sums[2]!.total![1]).toBe(`${hitChance(them.offense, 0, 9)}%`);
    expect(sums[1]!.total![1]).toMatch(/fire$/);
    expect(sums[6]!.total![0]).toBe("Combat XP, with Wisdom 1");
  });
  it("before a delve it can't say which monster, so the three must be the same (COMBAT-17)", () => {
    const [first, ...others] = (["rattlebones", "pond-serpent", "sasquatch"] as const).map((enemy) => {
      const dice = MONSTER_MOVES[enemy].map((m) => balance.combat.moves[m]);
      return [monsterStats(enemy, 12), dice, enemy in balance.combat.weakTo, enemy in balance.combat.attacksWith];
    });
    others.forEach((o) => expect(o).toEqual(first));
    expect(fightMath({ enemy: null, stage: 1, level: 1, tools: null })[3]!.lines.map(([w]) => w.split(",")[0])).toEqual(["Its usual move", "Its strong move"]);
  });
  it("with nothing on, says so", () => {
    const sums = fightMath({ enemy: "rattlebones", name: "Rattlebones", stage: 1, level: 1, tools: null });
    expect(sums).toHaveLength(6);
    expect(sums[3]!.title).toBe("How hard Rattlebones hits");
    expect(sums[3]!.note).toBe("You're wearing no armor.");
  });
});

describe("MATH-2: the pop-up", () => {
  it("opens on a tap, with every sum, and closes", async () => {
    render(<MathButton sums={() => gatherMath({ skill: "fishing", level: 2, tools: [tool("iron-fishing-pole")] })} />);
    const button = screen.getByRole("button", { name: "Math: your numbers here" });
    expect(button.querySelector("img")).toHaveAttribute("src", menuIcon("math"));
    await userEvent.click(button);
    const sheet = within(screen.getByRole("dialog", { name: "Your numbers now" }));
    expect(sheet.getAllByRole("region").map((r) => r.getAttribute("aria-label"))).toEqual(["A bite", "When something bites", "Each cast"]);
    expect(sheet.getByRole("region", { name: "A bite" })).toHaveTextContent("Your chance");
    await userEvent.click(sheet.getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });
});

describe("MATH-1: which pages have the button", () => {
  const KNOWN: Record<string, object> = {
    "/me": { signedIn: true },
    "/me/character": { character: { userName: "Wren", iconId: "fox", stats: { energy: { current: 100, max: 100 }, health: { current: 10, max: 10 } }, date: { dayCount: 0, year: 1, month: "sprong", day: 1 } } },
    "/me/farm": { farm: { name: "Wren Farm", iconId: "cottage" } },
    "/health": { ok: true, db: true },
    "/me/inventory": { items: [], tools: [] },
    "/me/battle": { battle: null },
    "/me/delving": { deepest: 3 },
    "/me/mail": { letters: [] },
  };
  const open = async (skills: object | null) => {
    forgetKnown();
    vi.stubGlobal("fetch", vi.fn(async (url: string) => {
      const path = url.replace("/api/v1", "").split("?")[0]!;
      const answer = path === "/me/skills" ? skills : KNOWN[path];
      return answer ? Response.json(answer) : new Response("{}", { status: 404 });
    }));
    render(<App />);
    await screen.findByRole("heading", { name: "Todos" });
  };
  const SKILLS = { skills: ["fishing", "mining", "foraging", "farming", "ranching", "combat"].map((skill) => ({ skill, level: 4, xp: 0, xpToNext: 100, chance: 64 })) };
  const button = () => screen.queryByRole("button", { name: "Math: your numbers here" });

  it("Fishing has it, beside Library, with their level; Todos and the Bag don't", async () => {
    await open(SKILLS);
    expect(button()).not.toBeInTheDocument();
    await openPlace("Bag");
    expect(button()).not.toBeInTheDocument();
    await openPlace("Fishing");
    await userEvent.click((await screen.findAllByRole("button", { name: "Math: your numbers here" }))[0]!);
    expect(screen.getByRole("region", { name: "A bite" })).toHaveTextContent("Fishing level 4+4%");
  });

  it("Delving has a fight at the level it's on", async () => {
    setOn("beta", true); // MISC-18
    await open(SKILLS);
    await openPlace("Delving");
    await userEvent.click((await screen.findAllByRole("button", { name: "Math: your numbers here" }))[0]!);
    expect(screen.getByRole("region", { name: "The monster hits" })).toHaveTextContent("Your Combat level 4−4%");
  });

  it("not before the levels are known", async () => {
    await open(null);
    await openPlace("Fishing");
    expect(button()).not.toBeInTheDocument();
  });
});
