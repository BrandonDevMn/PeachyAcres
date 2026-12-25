import { balance } from "@shared/balance";
import { readFileSync } from "node:fs";
import path from "node:path";
import { RUNES } from "@shared/magic";
import type { OwnedTool } from "@shared/tools";
import { eventText } from "../src/components/BattleScreen";
import { glowOf } from "../src/enchanted";
import { runeOn } from "../src/itemInfo";
import type { StandView } from "@shared/types";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BREWCE } from "../src/brewce";
import AlchemyScreen from "../src/components/AlchemyScreen";
import BagScreen from "../src/components/BagScreen";
import BrewceScreen from "../src/components/BrewceScreen";
import Inventory from "../src/components/Inventory";
import ItemCard from "../src/components/ItemCard";
import MagicTableScreen from "../src/components/MagicTableScreen";
import ToolCard from "../src/components/ToolCard";
import ToolRows from "../src/components/ToolRows";
import { FARM_BANNERS, TOWN_BANNERS } from "../src/icons";
import { matches } from "../src/inventory";
import { forgetKnown } from "../src/known";
import { PAGES } from "../src/menus";
import { energyFor, setMyTools } from "../src/myTools";
import { setOn } from "../src/switches";

// Covers docs/ux/alchemy.md, docs/ux/magic.md and Brewce's shop (docs/design/town.md), as the pages show them.

beforeEach(() => {
  forgetKnown();
  setMyTools(null);
  setOn("calm", true);
});
afterEach(() => {
  vi.unstubAllGlobals();
  setMyTools(null);
  setOn("calm", false);
});

type Bag = Record<string, number>;
const listOf = (bag: Bag) => Object.entries(bag).map(([itemId, quantity]) => ({ itemId, quantity }));
const STATS = { energy: { current: 400, max: 1000 }, health: { current: 10, max: 10 } };
const A = balance.alchemy;
const M = balance.magic;
const SCROLLS = Object.entries(M.recipes).map(([itemId, needs]) => ({ itemId, needs, energy: M.energy }));

/** A server of paths to answers; every POST is kept. */
function server(answers: Record<string, unknown>) {
  const posts: [string, unknown][] = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    const path = url.replace("/api/v1/me", "");
    if (init?.method === "POST") posts.push([path, JSON.parse(String(init.body))]);
    const answer = answers[`${init?.method ?? "GET"} ${path}`];
    if (answer === undefined) throw new Error(`unexpected ${init?.method ?? "GET"} ${path}`);
    return answer instanceof Response ? answer.clone() : Response.json(answer);
  }));
  return posts;
}
const refuse = (message: string) => Response.json({ error: { code: "not_enough", message } }, { status: 409 });

describe("TOWN-1, TOWN-6: Brewitched", () => {
  const shop = (bag: Bag, more: Record<string, unknown> = {}, built = false) => {
    const posts = server({
      "GET /inventory": { items: listOf(bag) },
      "GET /alchemy": { stands: [], nextCost: A.firstCost },
      "GET /magic-table": { built, cost: M.cost, recipes: SCROLLS },
      ...more,
    });
    const spies = { onOffline: vi.fn(), onToast: vi.fn(), onItems: vi.fn() };
    render(<BrewceScreen {...spies} random={() => 0} />);
    return { posts, ...spies };
  };
  const RICH = { glass: 5, stone: 25, "oak-wood": 25, paper: 5, gold: 750 };

  it("his page: a greeting, what he sells with its cost, Talk, and no Sell button", async () => {
    expect(PAGES.brewce).toMatchObject({ name: "Brewitched", tagline: "Wizard's Workshop" });
    expect(TOWN_BANNERS.brewce).toBe("/town/town-brewce.webp");
    shop({ ...RICH, glass: 2 });
    expect(await screen.findByTestId("brewce-says")).toHaveTextContent("Well, hex-cuse me! Lovely to see you, sprout!");
    expect(within(screen.getByRole("list", { name: "Alchemy Stand cost" })).getAllByRole("listitem").map((l) => l.textContent)).toEqual(["25 StoneYou have 25", "5 GlassYou need 3 more", "250 PeachiesYou have 750"]);
    expect(within(screen.getByRole("list", { name: "Magic Table cost" })).getAllByRole("listitem").map((l) => l.textContent)).toEqual(["25 Oak WoodYou have 25", "5 PaperYou have 5", "500 PeachiesYou have 750"]);
    expect(screen.getByRole("button", { name: "Buy Alchemy Stand 1" })).toBeDisabled();
    expect(screen.queryByRole("button", { name: /^Sell/ })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("tab", { name: "Talk" }));
    expect(screen.getByText(/no-frog-in-the-teacup policy/)).toBeInTheDocument();
  });

  it("says he's patient only when it's Peachies that are short", async () => {
    shop({ gold: 100 });
    expect(await screen.findByTestId("brewce-says")).toHaveTextContent(BREWCE.short);
  });

  it("asks first, then sells: his words, the toast and the Bag", async () => {
    const { posts, onToast, onItems } = shop(RICH, {
      "POST /alchemy": Response.json({ stands: [{ stand: 1, making: null, ready: false }], nextCost: {}, items: [] }, { status: 201 }),
    });
    await userEvent.click(await screen.findByRole("button", { name: "Buy Alchemy Stand 1" }));
    const ask = screen.getByRole("dialog", { name: "Buy Alchemy Stand 1?" });
    expect(ask).toHaveTextContent("Buy Alchemy Stand 1 for 25 Stone, 5 Glass and 250 Peachies?");
    await userEvent.click(within(ask).getByRole("button", { name: "Buy" }));
    await waitFor(() => expect(screen.getByTestId("brewce-says")).toHaveTextContent(BREWCE.soldStand));
    expect(posts).toEqual([["/alchemy", { stand: 1 }]]);
    expect(onToast).toHaveBeenCalledWith({ icon: "/icons/menu-alchemy.png", text: "Alchemy Stand 1 is yours" });
    expect(onItems).toHaveBeenCalledWith([]);
  });

  it("MAGIC-1: one table only; a refusal says his line", async () => {
    const { posts } = shop(RICH, { "POST /magic-table": refuse("You need 1 more Paper.") });
    await userEvent.click(await screen.findByRole("button", { name: "Buy Magic Table" }));
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Buy" }));
    await waitFor(() => expect(screen.getByTestId("brewce-says")).toHaveTextContent(BREWCE.short));
    expect(posts).toHaveLength(1);
  });

  it("MAGIC-1: with a table, only stands are left", async () => {
    shop(RICH, {}, true);
    await screen.findByRole("button", { name: "Buy Alchemy Stand 1" });
    expect(screen.queryByRole("button", { name: "Buy Magic Table" })).not.toBeInTheDocument();
  });

  it("no connection goes offline", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 500 })));
    const onOffline = vi.fn();
    render(<BrewceScreen onOffline={onOffline} />);
    expect(screen.getByRole("status")).toHaveTextContent("Brewce is looking for his glasses…");
    await waitFor(() => expect(onOffline).toHaveBeenCalled());
  });
});

describe("ALCHUI-1, ALCHUI-2: the Alchemy page", () => {
  const empty = (stand: number): StandView => ({ stand, making: null, ready: false });
  const page = (stands: StandView[], bag: Bag) => {
    const answer = { stands: stands.map((s) => ({ ...s, making: "health-potion", ready: false })), nextCost: {}, count: 1, got: [], stats: STATS, items: [] };
    const posts = server({ "GET /inventory": { items: listOf(bag) }, "GET /alchemy": { stands, nextCost: {} }, "POST /alchemy/loads": answer, "POST /alchemy/potions": { ...answer, got: [{ itemId: "health-potion", quantity: 1 }] } });
    const spies = { onOffline: vi.fn(), onToast: vi.fn(), onWalter: vi.fn(), onStats: vi.fn() };
    function Page() {
      const [now, setNow] = useState<never[] | null>(null);
      return <AlchemyScreen items={now} energy={500} onItems={(i) => setNow(i as never[])} {...spies} />;
    }
    render(<Page />);
    return { posts, ...spies };
  };

  it("has its banner; with none, leads to Brewce", async () => {
    expect(FARM_BANNERS.alchemy).toBe("/farm/alchemy-banner.webp");
    const { onWalter } = page([], {});
    expect(await screen.findByText("No alchemy stands yet.")).toBeInTheDocument();
    expect(screen.getByText("Brewce Charmwell sells them.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Visit Brewce" }));
    expect(onWalter).toHaveBeenCalled();
  });

  it("a card for each, with its picture; taking says what came out", async () => {
    const { posts, onToast } = page([empty(1), { stand: 2, making: "health-potion", ready: false }, { stand: 3, making: "health-potion", ready: true }], {});
    const cards = within(await screen.findByRole("list", { name: "Alchemy Stands" })).getAllByRole("listitem");
    expect(cards.map((c) => c.textContent)).toEqual(["Alchemy Stand 1EmptyLoad", "Alchemy Stand 2Brewing a Health Potion. Ready tomorrow.", "Alchemy Stand 3Health Potion readyTake"]);
    expect(cards.map((c) => c.querySelector("img")!.getAttribute("src"))).toEqual(["empty", "working", "ready"].map((s) => `/icons/alchemy-${s}.png`));
    const take = screen.getByRole("button", { name: "Take the Health Potion from Alchemy Stand 3" });
    await waitFor(() => expect(take).toBeEnabled());
    await userEvent.click(take);
    await waitFor(() => expect(posts).toEqual([["/alchemy/potions", { stand: 3 }]]));
    expect(onToast).toHaveBeenCalledWith({ icon: "/icons/item-health-potion.png", text: "+1 Health Potion" });
  });

  it("ALCH-3: loads with the fish there's most of, or the one picked", async () => {
    const { posts, onToast } = page([empty(1)], { coal: 1, "glass-bottle": 1, trout: 1, "mudpie-minnow": 4 });
    const load = await screen.findByRole("button", { name: "Load Alchemy Stand 1" });
    await waitFor(() => expect(load).toBeEnabled());
    await userEvent.click(load);
    const fish = within(screen.getByRole("radiogroup", { name: "Which fish?" })).getAllByRole("radio");
    expect(fish.map((f) => [f.textContent, f.getAttribute("aria-checked")])).toEqual([["Mudpie Minnow ×4", "true"], ["Trout ×1", "false"]]);
    expect(screen.getByText("You have 1 Coal, 1 Glass Bottle and 4 Mudpie Minnow")).toBeInTheDocument();
    // Three things to put in: smaller pictures, so it fits the pop-up.
    expect(screen.getByRole("img", { name: /= Health Potion$/ }).querySelector("img")).toHaveClass("h-6", "shrink-0");
    await userEvent.click(fish[1]!);
    await userEvent.click(within(screen.getByRole("group", { name: "Recipes" })).getByRole("button", { name: /Health Potion/ }));
    await waitFor(() => expect(posts).toEqual([["/alchemy/loads", { makes: "health-potion", with: "trout", stand: 1 }]]));
    expect(onToast).toHaveBeenCalledWith({ icon: "/icons/alchemy-working.png", text: "Loaded an alchemy stand" });
  });

  it("with no Common fish says so", async () => {
    page([empty(1)], { coal: 1, "clover-carp": 1 });
    const load = await screen.findByRole("button", { name: "Load Alchemy Stand 1" });
    await waitFor(() => expect(load).toBeEnabled());
    await userEvent.click(load);
    expect(screen.getByText("You need Glass Bottle and Common fish.")).toBeInTheDocument();
  });
});

describe("MAGICUI-1, MAGICUI-2, MAGICUI-3: the Magic Table page", () => {
  const axe = (over: Partial<OwnedTool> = {}): OwnedTool => ({ itemId: "iron-axe", id: null, usesLeft: 250, count: 1, inUse: false, ...over });
  const page = (bag: Bag, { tools = [] as OwnedTool[], energy = 500, enchant = null as unknown, built = true } = {}) => {
    setMyTools(tools);
    const posts = server({
      "GET /inventory": { items: listOf(bag), tools },
      "GET /magic-table": { built, cost: M.cost, recipes: SCROLLS },
      "POST /magic-table/crafts": { itemId: "firebolt-scroll", items: listOf({ "firebolt-scroll": 1 }), stats: STATS, tools },
      "POST /magic-table/enchantments": enchant ?? { itemId: "iron-axe", rune: "efficiency-1", stats: STATS, items: listOf({ "iron-axe": 1 }), tools: [axe({ id: "new", rune: "efficiency-1" })] },
    });
    const spies = { onOffline: vi.fn(), onToast: vi.fn(), onWalter: vi.fn(), onStats: vi.fn() };
    function Page() {
      const [now, setNow] = useState<never[] | null>(null);
      return <MagicTableScreen items={now} energy={energy} onItems={(i) => setNow(i as never[])} {...spies} />;
    }
    render(<Page />);
    return { posts, ...spies };
  };
  const enchanting = async (rune = "Efficiency 1") => within(await screen.findByRole("list", { name: "Enchanting" })).getByRole("button", { name: new RegExp(`^${rune}`) });

  it("with none, leads to Brewce", async () => {
    expect(FARM_BANNERS["magic-table"]).toBe("/farm/magic-table-banner.webp");
    const { onWalter } = page({}, { built: false });
    expect(await screen.findByText("No magic table yet.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Visit Brewce" }));
    expect(onWalter).toHaveBeenCalled();
  });

  it("a Firebolt Scroll is made like anything at the workbench, and says what it does", async () => {
    const { posts } = page({ paper: 1, coal: 1 });
    const scrolls = await screen.findByRole("list", { name: "Spell scrolls" });
    await userEvent.click(within(scrolls).getByRole("button", { name: /Firebolt Scroll/ }));
    const ask = within(screen.getByRole("dialog", { name: "Make a Firebolt Scroll?" }));
    expect(ask.getByText("1 to 6 fire damage, 60 energy to cast")).toBeInTheDocument();
    const make = ask.getByRole("button", { name: "Make · 100 energy" });
    await waitFor(() => expect(make).toBeEnabled());
    await userEvent.click(make);
    expect(await screen.findByText("You made a Firebolt Scroll!")).toBeInTheDocument();
    expect(posts).toEqual([["/magic-table/crafts", { itemId: "firebolt-scroll" }]]);
  });

  it("MAGIC-6: enchanting shows with no rune, off, saying what it needs", async () => {
    page({ "iron-axe": 1 }, { tools: [axe()] });
    const row = await enchanting();
    expect(row).toBeDisabled();
    expect(row).toHaveTextContent("Efficiency 1");
    expect(row).toHaveTextContent("25% less energy a use");
    expect(within(screen.getByRole("list", { name: "Enchanting" })).getAllByRole("button")).toHaveLength(27);
    expect(await enchanting("Fire 2")).toHaveTextContent("Sword: +2 damage, all of it fire. Armor: blocks 4 more fire damage");
    expect(await enchanting("Fire 2")).toHaveTextContent("Needs a Fire 2 Rune");
    expect(await enchanting("Wisdom 3")).toHaveTextContent("4 times the XP");
    expect(await enchanting("Fortune 1")).toHaveTextContent("+5% on each find's own chance, or rare fish 1.25 times as likely");
    expect(await enchanting("Luck 2")).toHaveTextContent("+10% chance, or to hit with a Sword");
    expect(await enchanting("Luck 2")).toHaveTextContent("Needs a Luck 2 Rune");
    expect(await enchanting("Unbreaking 3")).toHaveTextContent("Lasts 4 times as long");
    expect(row).toHaveTextContent("Needs an Efficiency 1 Rune");
  });

  it("a rune with no axe to put it on; an enchanted one doesn't count", async () => {
    page({ "efficiency-1": 1, "iron-axe": 1 }, { tools: [axe({ id: "done", rune: "efficiency-1" })] });
    const row = await enchanting();
    expect(row).toHaveTextContent("Needs a tool with no enchantment");
    expect(row).toBeDisabled();
  });

  it("MAGIC-3, MAGIC-5: which axe, a warning that the rune goes with it, then it's done", async () => {
    const { posts, onToast } = page({ "efficiency-1": 1, "iron-axe": 3 }, { tools: [axe({ id: "old", usesLeft: 40, inUse: true }), axe({ count: 2 })] });
    const row = await enchanting();
    await waitFor(() => expect(row).toBeEnabled());
    expect(row).toHaveTextContent("Ready to enchant");
    await userEvent.click(row);
    expect(screen.getByRole("dialog", { name: "Put Efficiency 1 on which?" })).toBeInTheDocument();
    await userEvent.click(within(screen.getByRole("list", { name: "Which one" })).getAllByRole("button")[0]!);
    expect(screen.getByRole("dialog", { name: "Put Efficiency 1 on your Iron Axe?" })).toHaveTextContent("37 energy a use instead of 50. The rune stays on it: when it breaks, the rune is gone too");
    await userEvent.click(screen.getByRole("button", { name: "Enchant · 100 energy" }));
    await waitFor(() => expect(posts).toEqual([["/magic-table/enchantments", { rune: "efficiency-1", itemId: "iron-axe", toolId: "old" }]]));
    await waitFor(() => expect(onToast).toHaveBeenCalledWith({ icon: "/icons/item-efficiency-1.png", text: "Your Iron Axe has Efficiency 1!" }));
  });

  it("with one axe there's nothing to choose; a refusal shows the server's words", async () => {
    page({ "efficiency-1": 1, "iron-axe": 1 }, { tools: [axe()], enchant: refuse("You need 1 more Efficiency 1 Rune.") });
    const row = await enchanting();
    await waitFor(() => expect(row).toBeEnabled());
    await userEvent.click(row);
    await userEvent.click(screen.getByRole("button", { name: "Enchant · 100 energy" }));
    expect(await screen.findByText("You need 1 more Efficiency 1 Rune.")).toBeInTheDocument();
  });

  it("MAGICUI-4: an enchanted tool says so where it's used, and costs less there", () => {
    const tools = [axe({ id: "magic", inUse: true, rune: "efficiency-1" })];
    setMyTools(tools);
    expect(energyFor("axe", tools)).toBe(37);
    render(<ToolCard kind="axe" items={[]} noTool="" onOffline={() => {}} />);
    expect(screen.getByRole("button", { name: /Iron Axe/ })).toHaveTextContent("37 energy a use instead of 50");
  });
});

describe("MAGICUI-5: an enchanted tool glows, and has its own name and numbers", () => {
  const axe = (id: string, rune?: "efficiency-1"): OwnedTool => ({ itemId: "iron-axe", id, usesLeft: 200, count: 1, inUse: id === "a", ...(rune ? { rune } : {}) });
  const glowing = (el: Element) => el.querySelectorAll("img.enchanted").length;

  it("in Currently using and the picker, only the one with the rune", async () => {
    const tools = [axe("a", "efficiency-1"), axe("b")];
    setMyTools(tools);
    const { container } = render(<ToolRows named label="Which one" tools={tools} />);
    expect(within(container).getAllByRole("listitem").map(glowing)).toEqual([1, 0]);
    render(<ToolCard kind="axe" items={[]} noTool="" onOffline={() => {}} />);
    expect(glowing(screen.getByRole("button", { name: /Iron Axe/ }))).toBe(1);
  });

  it.each(["grid", "list"] as const)("in the Bag as a %s it stands on its own, before the plain ones", (view) => {
    const items = [{ itemId: "iron-axe" as const, quantity: 3 }, { itemId: "gold-axe" as const, quantity: 1 }];
    const { container, rerender } = render(<Inventory label="Bag" view={view} items={items} tools={[axe("a"), axe("b", "efficiency-1"), axe("c")]} />);
    expect(within(container).getAllByRole("button").map((b) => b.getAttribute("aria-label"))).toEqual(["Iron Axe, Efficiency 1, 1", "Iron Axe, 2", "Gold Axe, 1"]);
    expect(within(container).getAllByRole("listitem").map(glowing)).toEqual([1, 0, 0]);
    rerender(<Inventory label="Bag" view={view} items={[{ itemId: "iron-axe", quantity: 1 }]} tools={[axe("b", "efficiency-1")]} />);
    expect(within(container).getAllByRole("button").map((b) => b.getAttribute("aria-label"))).toEqual(["Iron Axe, Efficiency 1, 1"]);
    rerender(<Inventory label="Bag" view={view} items={items} />);
    expect(glowing(container)).toBe(0);
  });

  it("its card has its name and its own energy, and compares with a plain one in use", async () => {
    render(<ItemCard item={{ itemId: "iron-axe", quantity: 1, rune: "efficiency-1" }} inUse={axe("a")} onClosed={() => {}} />);
    const card = screen.getByTestId("item-card");
    expect(glowing(card)).toBe(1);
    expect(within(card).getByRole("heading", { level: 2 })).toHaveTextContent("Iron Axe, Efficiency 1 ×1");
    expect(screen.getByTestId("item-does")).toHaveTextContent("37 energy a try, +15% chance, lasts 250 uses");
    await userEvent.click(within(card).getByRole("tab", { name: "Compare" }));
    expect(card).toHaveTextContent("Next to your Iron Axe");
    expect(card).toHaveTextContent("Energy50 → 37 better");
  });

  it("a plain one's card is as it was, and search finds the rune's name", () => {
    render(<ItemCard item={{ itemId: "iron-axe", quantity: 2 }} onClosed={() => {}} />);
    expect(glowing(screen.getByTestId("item-card"))).toBe(0);
    expect(screen.getByTestId("item-does")).toHaveTextContent("50 energy a try");
    expect([matches("iron-axe", "effic", "Iron Axe, Efficiency 1"), matches("iron-axe", "effic")]).toEqual([true, false]);
  });

  it("in the Bag, each one's card acts on its own tool", async () => {
    const tools = [axe("a"), axe("b", "efficiency-1")];
    setMyTools(tools);
    const items = [{ itemId: "iron-axe" as const, quantity: 2 }];
    const posts: unknown[] = [];
    vi.stubGlobal("fetch", vi.fn(async (_url: string, init?: RequestInit) => {
      if (init?.body) posts.push(JSON.parse(String(init.body)));
      return Response.json({ items, tools });
    }));
    const onToast = vi.fn();
    render(<BagScreen onOffline={() => {}} onToast={onToast} />);
    await userEvent.click(await screen.findByRole("button", { name: "Iron Axe, Efficiency 1, 1" }));
    await userEvent.click(within(screen.getByTestId("item-card")).getByRole("button", { name: "Use" }));
    await waitFor(() => expect(onToast).toHaveBeenCalledWith({ icon: "/icons/item-iron-axe.png", text: "Using your Iron Axe, Efficiency 1" }));
    expect(posts).toEqual([expect.objectContaining({ itemId: "iron-axe", toolId: "b" })]);
  });

  it("says what each new kind does on that very tool, with a glow of its own", () => {
    expect([
      runeOn("wisdom-2", "iron-axe"), runeOn("wisdom-3", "iron-watering-can"), runeOn("wisdom-1", "iron-armor"),
      runeOn("fortune-2", "iron-pickaxe"), runeOn("fortune-2", "fishing-pole"), runeOn("fire-1", "iron-sword"), runeOn("water-3", "iron-armor"),
    ]).toEqual([
      "30 XP a use instead of 10", "4 XP a crop watered instead of 1", "20 XP a hit taken instead of 10",
      "+10% on each find's own chance", "Rare fish and better 1.5 times as likely", "Hits for 5 to 10 fire damage instead of 4 to 9", "Blocks 10 water damage a hit instead of 4",
    ]);
    const css = readFileSync(path.resolve(import.meta.dirname, "../src/index.css"), "utf8");
    const kinds = [...new Set(RUNES.map((r) => glowOf(r)))];
    expect(kinds).toHaveLength(9);
    for (const glow of kinds) expect(css).toContain(`.${glow.split(" ")[1]} { --rune:`);
  });

  it("COMBAT-20, BATTLEUI-2: a Sword's element is said in a fight", () => {
    expect(eventText({ type: "you_hit", amount: 7, element: "fire" }, "sasquatch", "Iron Sword")).toBe("You swung your Iron Sword at Sasquatch! It hit, dealing 7 fire damage.");
    expect(eventText({ type: "you_hit", amount: 7, element: "fire", weak: true }, "sasquatch")).toContain("dealing 7 fire damage. Sasquatch is weak to fire!");
  });

  it("each kind of rune glows in its own color and says what it does on that tool", () => {
    const one = (itemId: OwnedTool["itemId"], rune: OwnedTool["rune"], usesLeft = 100): OwnedTool => ({ itemId, id: `${itemId}-${rune}`, usesLeft, count: 1, inUse: false, rune });
    const tools = [one("iron-axe", "efficiency-3"), one("iron-axe", "luck-1"), one("iron-sword", "luck-2"), one("iron-armor", "unbreaking-3", 900)];
    const { container } = render(<ToolRows named label="Which one" tools={tools} />);
    const rows = within(container).getAllByRole("listitem");
    expect(rows.map((r) => r.querySelector("img.enchanted")!.className.match(/glow-\w+/)![0])).toEqual(["glow-efficiency", "glow-luck", "glow-luck", "glow-unbreaking"]);
    expect(rows.map((r) => r.textContent)).toEqual([
      "Iron Axe, Efficiency 3100 of 250 uses left25 energy a use instead of 50",
      "Iron Axe, Luck 1100 of 250 uses left+20% chance instead of +15%",
      "Iron Sword, Luck 2100 of 250 uses left+25% to hit instead of +15%",
      "Iron Armor, Unbreaking 3900 of 1,000 uses left1,000 uses when new instead of 250",
    ]);
  });
});
