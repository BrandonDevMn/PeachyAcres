import { balance } from "@shared/balance";
import { readFileSync } from "node:fs";
import path from "node:path";
import { RUNES } from "@shared/magic";
import type { OwnedTool } from "@shared/tools";
import { eventText } from "../src/components/BattleScreen";
import { glowOf } from "../src/enchanted";
import { runeOn } from "../src/itemInfo";
import type { StandView } from "@shared/types";
import { swapOf } from "@shared/swaps";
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
import { LibraryContext } from "../src/components/LibraryIcon";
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
const SCROLLS = Object.entries(M.recipes).map(([itemId, needs]) => ({ itemId, needs, energy: M.energy, ...(swapOf(itemId) && { swap: swapOf(itemId) }) }));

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
    const spies = { onOffline: vi.fn(), onToast: vi.fn(), onItems: vi.fn(), onSell: vi.fn() };
    render(<BrewceScreen {...spies} random={() => 0} />);
    return { posts, ...spies };
  };
  const RICH = { glass: 5, stone: 25, "wood-planks": 25, paper: 5, gold: 750 };

  it("his page: a greeting, what he sells with its cost, Talk, and a Sell button (TOWNUI-3)", async () => {
    expect(PAGES.brewce).toMatchObject({ name: "Brewitched", tagline: "Wizard's Workshop" });
    expect(TOWN_BANNERS.brewce).toBe("/town/town-brewce.webp");
    const { onSell } = shop({ ...RICH, glass: 2 });
    expect(await screen.findByTestId("brewce-says")).toHaveTextContent("Well, hex-cuse me! Lovely to see you, sprout!");
    expect(within(screen.getByRole("list", { name: "Alchemy Stand cost" })).getAllByRole("listitem").map((l) => l.textContent)).toEqual(["25 StoneYou have 25", "5 GlassYou need 3 more", "250 PeachiesYou have 750"]);
    expect(within(screen.getByRole("list", { name: "Magic Table cost" })).getAllByRole("listitem").map((l) => l.textContent)).toEqual(["25 Wood PlanksYou have 25", "5 PaperYou have 5", "500 PeachiesYou have 750"]);
    expect(screen.getByRole("button", { name: "Buy Alchemy Stand 1" })).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "Sell to Brewce" }));
    expect(onSell).toHaveBeenCalled();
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
  const page = (bag: Bag, { tools = [] as OwnedTool[], energy = 500, enchant = null as unknown, built = true, openLibrary = (() => {}) as (page: string) => void } = {}) => {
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
      return (
        <LibraryContext.Provider value={openLibrary}>
          <MagicTableScreen items={now} energy={energy} onItems={(i) => setNow(i as never[])} {...spies} />
        </LibraryContext.Provider>
      );
    }
    render(<Page />);
    return { posts, ...spies };
  };
  const enchantButton = () => screen.getByRole("button", { name: "Enchant · 100 energy" });
  /** Taps the Rune square, checks what it offers, and picks one. */
  const pickRune = async (which: RegExp, offered: string[]) => {
    const spot = await screen.findByRole("button", { name: "Pick a rune" });
    await waitFor(() => expect(spot).toBeEnabled());
    await userEvent.click(spot);
    const rows = within(within(screen.getByRole("dialog", { name: "Which rune?" })).getByRole("list", { name: "Your runes" })).getAllByRole("button");
    expect(rows).toHaveLength(offered.length);
    offered.forEach((name) => expect(rows.some((r) => r.textContent!.includes(name))).toBe(true));
    await userEvent.click(rows.find((r) => which.test(r.textContent!))!);
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  };
  const pickItem = async (which: RegExp, title: string | RegExp) => {
    const spot = await screen.findByRole("button", { name: "Pick an item" });
    await waitFor(() => expect(spot).toBeEnabled());
    await userEvent.click(spot);
    await userEvent.click(within(screen.getByRole("dialog", { name: title })).getAllByRole("button", { name: which })[0]!);
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  };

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

  it("MAGICUI-6, MAGIC-11: runes are made under the enchanting, a tier at a time", async () => {
    const { posts } = page({ "willow-wood": 10, honey: 10 });
    const first = await screen.findByRole("list", { name: "Tier 1 runes" });
    expect(within(first).getAllByRole("button")).toHaveLength(8);
    expect(within(screen.getByRole("list", { name: "Spell scrolls" })).getAllByRole("button")).toHaveLength(1);
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual(["Spell scrolls", "Enchanting", "Runes"]);
    await userEvent.click(screen.getByRole("radio", { name: "Tier 2" }));
    const second = within(screen.getByRole("list", { name: "Tier 2 runes" }));
    expect(second.getByRole("button", { name: /Efficiency 2 Rune/ })).toHaveTextContent("Ready to make");
    expect(second.getByRole("button", { name: /Water 2 Rune/ })).toHaveTextContent("Needs 10 more Common fish");
    await userEvent.click(second.getByRole("button", { name: /Efficiency 2 Rune/ }));
    const ask = within(screen.getByRole("dialog", { name: "Make an Efficiency 2 Rune?" }));
    expect(ask.getByText("35% less energy a use")).toBeInTheDocument();
    const make = ask.getByRole("button", { name: "Make · 100 energy" });
    await waitFor(() => expect(make).toBeEnabled());
    await userEvent.click(make);
    await waitFor(() => expect(posts).toEqual([["/magic-table/crafts", { itemId: "efficiency-2" }]]));
  });

  it("MAGICUI-6: a Water rune mixes the Common fish there are, most first, and says which", async () => {
    const { posts } = page({ "maple-wood": 10, trout: 3, "puddle-perch": 6, "acorn-chub": 4, "thunder-pike": 50 });
    await userEvent.click(within(await screen.findByRole("list", { name: "Tier 1 runes" })).getByRole("button", { name: /Water 1 Rune/ }));
    const ask = within(screen.getByRole("dialog", { name: "Make a Water 1 Rune?" }));
    expect(ask.getByRole("img", { name: "10 Maple Wood + 10 Common fish + 100 energy = Water 1 Rune" })).toBeInTheDocument();
    expect(ask.getByText("Uses 6 Puddle Perch and 4 Acorn Chub")).toBeInTheDocument();
    expect(ask.queryByRole("radiogroup")).toBeNull();
    const make = ask.getByRole("button", { name: "Make · 100 energy" });
    await waitFor(() => expect(make).toBeEnabled());
    await userEvent.click(make);
    await waitFor(() => expect(posts).toEqual([["/magic-table/crafts", { itemId: "water-1", with: { "puddle-perch": 6, "acorn-chub": 4 } }]]));
  });

  it("MAGICUI-2: with no rune, says so and leads to the library's list; nothing to press yet", async () => {
    const openLibrary = vi.fn();
    page({ "iron-axe": 1 }, { tools: [axe()], openLibrary });
    const rune = await screen.findByRole("button", { name: "Pick a rune" });
    await waitFor(() => expect(rune).toBeEnabled());
    expect(enchantButton()).toBeDisabled();
    expect(screen.getByTestId("result")).toHaveTextContent("?");
    await userEvent.click(rune);
    const pick = within(screen.getByRole("dialog", { name: "Which rune?" }));
    expect(pick.getByText("You have no runes. You can make them at the bottom of this page.")).toBeInTheDocument();
    await userEvent.click(pick.getByRole("button", { name: "See all 24 in the library" }));
    expect(openLibrary).toHaveBeenCalledWith("how:magic");
  });

  it("MAGICUI-2, MAGIC-3: only the runes they have; then only what one goes on, with no rune yet", async () => {
    page({ "efficiency-1": 2, "fire-2": 1, "iron-axe": 2, "iron-sword": 1 }, { tools: [axe(), axe({ id: "done", rune: "luck-1" }), axe({ itemId: "iron-sword" })] });
    await pickRune(/Fire 2/, ["Efficiency 1", "Fire 2"]);
    expect(screen.getByText(/Now pick an item/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Pick an item" }));
    const rows = within(screen.getByRole("dialog", { name: "Put Fire 2 on which?" })).getAllByRole("listitem");
    expect(rows).toHaveLength(1);
    expect(rows[0]).toHaveTextContent("Iron Sword");
  });

  it("MAGICUI-2: the item first; the other square then only has runes that go on it", async () => {
    page({ "efficiency-1": 1, "fire-2": 1, "iron-axe": 1 }, { tools: [axe()] });
    await pickItem(/Iron Axe/, "Which item?");
    expect(screen.getByText("Now pick a rune.")).toBeInTheDocument();
    await pickRune(/Efficiency 1/, ["Efficiency 1"]);
    await waitFor(() => expect(enchantButton()).toBeEnabled());
  });

  it("MAGICUI-2: a rune for nothing they have, and an item with no rune for it", async () => {
    page({ "fire-2": 1, "iron-axe": 1 }, { tools: [axe()] });
    await pickRune(/Fire 2/, ["Fire 2"]);
    await userEvent.click(screen.getByRole("button", { name: "Pick an item" }));
    expect(screen.getByText("You have nothing Fire 2 can go on. An item holds one rune, for good.")).toBeInTheDocument();
  });

  it("MAGICUI-3, MAGIC-5, MAGIC-6: what it makes, a warning that the rune goes with it, then it's done and both are empty", async () => {
    const { posts, onToast } = page({ "efficiency-1": 1, "iron-axe": 3 }, { tools: [axe({ id: "old", usesLeft: 40, inUse: true }), axe({ count: 2 })] });
    await pickRune(/Efficiency 1/, ["Efficiency 1"]);
    await pickItem(/Iron Axe/, "Put Efficiency 1 on which?");
    expect(screen.getByTestId("result").querySelector("img.enchanted")).toBeInTheDocument();
    const card = screen.getByRole("region", { name: "Enchanting" });
    expect(card).toHaveTextContent("Iron Axe, Efficiency 1");
    expect(card).toHaveTextContent("37 energy a use instead of 50");
    expect(card).toHaveTextContent("when it breaks, the rune is gone too");
    expect(screen.getByRole("button", { name: /^Rune: Efficiency 1.*Pick another$/ })).toBeEnabled();
    await userEvent.click(enchantButton());
    await waitFor(() => expect(posts).toEqual([["/magic-table/enchantments", { rune: "efficiency-1", itemId: "iron-axe", toolId: "old" }]]));
    await waitFor(() => expect(onToast).toHaveBeenCalledWith({ icon: "/icons/item-efficiency-1.png", text: "Your Iron Axe has Efficiency 1!" }));
    expect(screen.getByRole("button", { name: "Pick a rune" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Pick an item" })).toBeInTheDocument();
  });

  it("MAGICUI-3: a refusal shows the server's words", async () => {
    page({ "efficiency-1": 1, "iron-axe": 1 }, { tools: [axe()], enchant: refuse("You need 1 more Efficiency 1 Rune.") });
    await pickRune(/Efficiency 1/, ["Efficiency 1"]);
    await pickItem(/Iron Axe/, /on which/);
    await userEvent.click(enchantButton());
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
      runeOn("fire-1", "iron-sword"), runeOn("water-3", "iron-armor"),
    ]).toEqual([
      "30 XP a use instead of 10", "4 XP a crop watered instead of 1", "20 XP a hit taken instead of 10",
      "Hits for 5 to 10 fire damage instead of 4 to 9", "Blocks 10 water damage a hit instead of 4",
    ]);
    const css = readFileSync(path.resolve(import.meta.dirname, "../src/index.css"), "utf8");
    const kinds = [...new Set(RUNES.map((r) => glowOf(r)))];
    expect(kinds).toHaveLength(8);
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
