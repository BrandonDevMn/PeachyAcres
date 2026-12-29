import { balance } from "@shared/balance";
import { swapOf } from "@shared/swaps";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../src/App";
import WorkbenchScreen, { KitchenScreen } from "../src/components/WorkbenchScreen";
import { FARM_BANNERS } from "../src/icons";
import { forgetKnown } from "../src/known";
import { asksForEnergy } from "./helpers/energy";
import { openPlace } from "./helpers/nav";
import { setOn } from "../src/switches";

// Covers docs/ux/workbench.md, and docs/design/crafting.md as the page shows it.

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));
beforeEach(() => forgetKnown());
afterEach(() => vi.unstubAllGlobals());

const recipes = Object.entries(balance.crafting.recipes).map(([itemId, needs]) => (itemId === "wood-planks" ? { itemId, needs, energy: 0, swap: swapOf(itemId), most: 9999 } : { itemId, needs, energy: 100 }));
type Bag = Record<string, number>;
const listOf = (bag: Bag) => Object.entries(bag).filter(([, n]) => n > 0).map(([itemId, quantity]) => ({ itemId, quantity })) as never[];
const calm = (yes: boolean) => setOn("calm", yes);

function setup(bag: Bag, { built = true, energy = 1000, craft = "ok" as "ok" | "409" | "fail" } = {}) {
  let left = energy;
  const fetch = vi.fn(async (url: string, init?: RequestInit) => {
    if (url === "/api/v1/me/workbench") return Response.json({ built, cost: balance.crafting.workbenchCost, recipes });
    if (url === "/api/v1/me/inventory") return Response.json({ items: listOf(bag) });
    if (url === "/api/v1/me/workbench/crafts") {
      if (craft === "fail") return new Response("", { status: 500 });
      if (craft === "409") {
        bag.stone = 0;
        return Response.json({ error: { code: "not_enough", message: "You need 3 more Stone." } }, { status: 409 });
      }
      const { itemId } = JSON.parse(String(init!.body)) as { itemId: keyof typeof balance.crafting.recipes };
      for (const [id, n] of Object.entries(balance.crafting.recipes[itemId])) bag[id]! -= n;
      bag[itemId] = (bag[itemId] ?? 0) + 1;
      left -= 10;
      return Response.json({ itemId, items: listOf(bag), stats: { energy: { current: left, max: 1000 }, health: { current: 10, max: 10 } }, tools: [] });
    }
    throw new Error(`unexpected ${url}`);
  });
  vi.stubGlobal("fetch", fetch);
  const spies = { onOffline: vi.fn(), onToast: vi.fn(), onWalter: vi.fn() };
  function Page() {
    const [items, setItems] = useState<never[] | null>(null);
    const [now, setNow] = useState(energy);
    return <WorkbenchScreen items={items} energy={now} onItems={(i) => setItems(i as never[])} onStats={(s) => setNow(s.energy.current)} {...spies} />;
  }
  render(<Page />);
  return { fetch, ...spies };
}
const card = (name: RegExp) => within(screen.getByRole("list", { name: "Stone tools and armor" })).getByRole("button", { name });
const craftButton = async () => {
  const button = screen.getByRole("button", { name: "Craft · 100 energy" });
  await waitFor(() => expect(button).toBeEnabled());
  return button;
};

describe("CRAFTUI-1: the Workbench page", () => {
  it("is a tile in Your farm, making sixteen, with its own banner", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url === "/api/v1/me") return Response.json({ signedIn: true });
        if (url === "/api/v1/me/character") return Response.json({ character: { userName: "SunnyPeach42", iconId: "fox", date: { dayCount: 0, year: 1, month: "sprong", day: 1 } } });
        if (url === "/api/v1/me/farm") return Response.json({ farm: { name: "Bramble Farm", iconId: "cottage" } });
        if (url === "/api/v1/health") return Response.json({ ok: true, db: true });
        if (url === "/api/v1/me/inventory") return Response.json({ items: [] });
        if (url === "/api/v1/me/workbench") return Response.json({ built: true, cost: {}, recipes });
        return new Response("", { status: 500 });
      }),
    );
    render(<App />);
    await screen.findByRole("heading", { name: "Todos" });
    await openPlace("Workbench");
    expect(await screen.findByRole("list", { name: "Stone tools and armor" })).toBeInTheDocument();
    expect(screen.getByTestId("location-banner").querySelector("img")).toHaveAttribute("src", FARM_BANNERS.workbench);
    await userEvent.click(screen.getByRole("button", { name: "Open The Crossroads" }));
    expect(within(screen.getByRole("region", { name: "Your farm" })).getAllByRole("button")).toHaveLength(16);
  });

  it("with none built says so and leads to Walter", async () => {
    const { onWalter } = setup({}, { built: false });
    expect(screen.getByRole("status")).toHaveTextContent("Dusting off the workbench…");
    expect(await screen.findByText("No workbench yet.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Visit Walter" }));
    expect(onWalter).toHaveBeenCalled();
  });

  it("a failed read goes offline", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 500 })));
    const onOffline = vi.fn();
    render(<WorkbenchScreen items={[]} energy={1000} onItems={() => {}} onStats={() => {}} onOffline={onOffline} onWalter={() => {}} />);
    await waitFor(() => expect(onOffline).toHaveBeenCalled());
  });
});

describe("CRAFTUI-2, CRAFTUI-3: the recipes", () => {
  it("CRAFT-8: Glass Bottle and Paper stand after planks, for alchemy and magic", async () => {
    setup({ glass: 1 });
    const list = await screen.findByRole("list", { name: "Alchemy and magic" });
    expect(within(list).getAllByRole("button").map((b) => b.textContent)).toEqual(["Glass Bottle1+100=Ready to craft", "Paper1+100=Needs 1 more Wood Planks"]);
    expect(screen.getAllByRole("heading", { level: 2 }).slice(0, 2).map((h) => h.textContent)).toEqual(["Planks", "Alchemy and magic"]);
    await userEvent.click(within(list).getByRole("button", { name: /^Paper/ }));
    expect(screen.getByRole("dialog", { name: "Make Paper?" })).toBeInTheDocument();
  });

  it("every recipe is an equation under its tier, saying in words whether it can be made", async () => {
    setup({ "wood-planks": 2, stone: 2 });
    const list = await screen.findByRole("list", { name: "Stone tools and armor" });
    expect(within(list).getAllByRole("button").map((b) => b.textContent)).toEqual([
      "Stone Fishing pole4+1+100=Needs 2 more Wood Planks",
      "Stone Pickaxe2+3+100=Needs 1 more Stone",
      "Stone Axe2+3+100=Needs 1 more Stone",
      "Stone Watering can1+4+100=Needs 2 more Stone",
      "Stone Sword1+2+100=Ready to craft",
      "Stone Milk pail2+1+100=Ready to craft",
      "Stone Armor6+100=Needs 4 more Stone",
    ]);
    expect(within(list).getByRole("img", { name: "2 Wood Planks + 3 Stone + 100 energy = Stone Axe" })).toBeInTheDocument();
    // What there isn't enough of is red.
    expect(within(card(/Stone Axe/)).getByText("3").className).toContain("text-red-700");
    expect(within(card(/Stone Axe/)).getByText("2").className).not.toContain("text-red-700");
    expect(within(screen.getByRole("list", { name: "Iron tools and armor" })).getByRole("img", { name: "2 Wood Planks + 3 Iron Ingot + 100 energy = Iron Pickaxe" })).toBeInTheDocument();
    expect(within(screen.getByRole("list", { name: "Gold tools and armor" })).getAllByRole("button")).toHaveLength(7);
  });

  it("CRAFT-7: cutting a Diamond comes first under the Diamond tools and armor", async () => {
    setup({ "uncut-diamond": 1 });
    const list = await screen.findByRole("list", { name: "Diamond tools and armor" });
    const rows = within(list).getAllByRole("button");
    expect(rows).toHaveLength(8);
    expect(within(rows[0]!).getByRole("img", { name: "1 Uncut Diamond + 100 energy = Diamond" })).toBeInTheDocument();
    expect(rows[0]).toHaveTextContent("Ready to craft");
    expect(within(list).getByRole("img", { name: "2 Wood Planks + 3 Diamond + 100 energy = Diamond Pickaxe" })).toBeInTheDocument();
    await userEvent.click(rows[0]!);
    expect(screen.getByRole("dialog", { name: "Make a Diamond?" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Recipes" })).toBeNull();
  });

  it("CRAFT-3: armor takes 6 of its material and nothing else, and there's no Wooden kind", async () => {
    setup({ stone: 6 });
    const list = await screen.findByRole("list", { name: "Stone tools and armor" });
    expect(within(list).getByRole("img", { name: "6 Stone + 100 energy = Stone Armor" })).toBeInTheDocument();
    expect(screen.queryByText(/Wooden/)).toBeNull();
  });

  it("a tap asks first, with the equation and what the tool does", async () => {
    setup({ stone: 2 });
    await screen.findByRole("list", { name: "Stone tools and armor" });
    await userEvent.click(card(/Stone Pickaxe/));
    const sheet = screen.getByRole("dialog", { name: "Make a Stone Pickaxe?" });
    expect(within(sheet).getByRole("img", { name: "2 Wood Planks + 3 Stone + 100 energy = Stone Pickaxe" })).toBeInTheDocument();
    expect(sheet).toHaveTextContent("lasts 150 uses");
    expect(within(sheet).getByRole("button", { name: "Craft · 100 energy" })).toBeDisabled();
    expect(sheet).toHaveTextContent("You need 2 more Wood Planks and 1 more Stone.");
    await userEvent.click(within(sheet).getByRole("button", { name: "Not now" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("too tired says how much energy", async () => {
    setup({ "wood-planks": 9, stone: 9 }, { energy: 40 });
    await screen.findByRole("list", { name: "Stone tools and armor" });
    expect(card(/Stone Axe/)).toHaveTextContent("Needs 100 energy");
    await userEvent.click(card(/Stone Axe/));
    await asksForEnergy(within(screen.getByRole("dialog")).getByRole("button", { name: /^Craft/ }), 100); // DS-20
  });
});

describe("CRAFTUI-8, CRAFT-9: sawing planks", () => {
  async function saw(bag: Bag, energy = 0) {
    calm(true);
    const sent: { itemId: string; with: string; quantity: number }[] = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
      if (url === "/api/v1/me/workbench") return Response.json({ built: true, cost: {}, recipes });
      if (url === "/api/v1/me/workbench/crafts") {
        const body = JSON.parse(String(init!.body)) as (typeof sent)[number];
        sent.push(body);
        bag[body.with]! -= body.quantity;
        bag["wood-planks"] = (bag["wood-planks"] ?? 0) + body.quantity;
        return Response.json({ itemId: "wood-planks", items: listOf(bag), stats: { energy: { current: energy, max: 1000 }, health: { current: 10, max: 10 } }, tools: [] });
      }
      return Response.json({ items: listOf(bag) });
    }));
    function Page() {
      const [items, setItems] = useState<never[] | null>(null);
      return <WorkbenchScreen items={items} energy={energy} onItems={(i) => setItems(i as never[])} onStats={() => {}} onOffline={() => {}} onWalter={() => {}} />;
    }
    render(<Page />);
    const list = await screen.findByRole("list", { name: "Planks" });
    await userEvent.click(within(list).getByRole("button"));
    return { sent, list };
  }

  it("Oak first, whatever there's most of; any wood, as many as there are, and no energy", async () => {
    const { sent, list } = await saw({ "cherry-wood": 40, "oak-wood": 12 });
    expect(within(list).getByRole("img", { name: "1 Oak Wood = Wood Planks" })).toBeInTheDocument();
    expect(list).toHaveTextContent("Ready to craft");
    expect(within(screen.getByRole("radiogroup", { name: "Which wood?" })).getAllByRole("radio").map((r) => `${r.textContent} ${r.getAttribute("aria-checked")}`)).toEqual(["Oak Wood ×12 true", "Cherry Wood ×40 false"]);
    const go = () => screen.getByRole("button", { name: /^Craft( [\d,]+)?$/ });
    await waitFor(() => expect(go()).toBeEnabled());
    await userEvent.click(screen.getByRole("button", { name: "All" }));
    expect(go()).toHaveTextContent("Craft 12");
    await userEvent.click(go());
    expect(await screen.findByText("You made 12 Wood Planks!")).toBeInTheDocument();
    // The Oak is gone: Cherry is what's left, and starts at 1 again.
    await userEvent.click(screen.getByRole("button", { name: "Craft more" }));
    expect(go()).toHaveTextContent("Craft 1");
    await userEvent.clear(screen.getByRole("textbox", { name: "How many" }));
    expect(go()).toBeDisabled();
    await userEvent.type(screen.getByRole("textbox", { name: "How many" }), "7");
    await userEvent.click(go());
    await waitFor(() => expect(sent).toEqual([{ itemId: "wood-planks", with: "oak-wood", quantity: 12 }, { itemId: "wood-planks", with: "cherry-wood", quantity: 7 }]));
  });

  it("with no wood, says so", async () => {
    await saw({ stone: 5 });
    expect(screen.getByRole("dialog", { name: "Make Wood Planks?" })).toHaveTextContent("You need 1 more wood.");
    expect(screen.getByRole("button", { name: "Craft" })).toBeDisabled();
  });
});

describe("CRAFTUI-4, CRAFTUI-5: making one", () => {
  it("plays the scene, a tap skips it, then the tool, and another until something runs out", async () => {
    calm(false);
    setup({ "wood-planks": 4, stone: 6 });
    await screen.findByRole("list", { name: "Stone tools and armor" });
    await userEvent.click(card(/Stone Pickaxe/));
    await userEvent.click(await craftButton());
    expect(screen.getByRole("dialog", { name: "Making a Stone Pickaxe…" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Skip" }));
    expect(await screen.findByRole("dialog", { name: "You made a Stone Pickaxe!" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Craft another" }));
    fireEvent.click(screen.getByRole("button", { name: "Skip" }));
    expect(await screen.findByText("You need 2 more Wood Planks and 3 more Stone for another.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Craft another" })).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "Done" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(card(/Stone Pickaxe/)).toHaveTextContent("Needs 2 more Wood Planks and 3 more Stone");
  });

  it("Reduce Motion: the tool shows at once", async () => {
    calm(true);
    setup({ "wood-planks": 2, stone: 3 });
    await screen.findByRole("list", { name: "Stone tools and armor" });
    await userEvent.click(card(/Stone Axe/));
    await userEvent.click(await craftButton());
    expect(await screen.findByText("You made a Stone Axe!", {}, { timeout: 500 })).toBeInTheDocument();
  });

  it("closed before it's done, a toast says it", async () => {
    calm(false);
    const { onToast } = setup({ "wood-planks": 2, stone: 3 });
    await screen.findByRole("list", { name: "Stone tools and armor" });
    await userEvent.click(card(/Stone Axe/));
    await userEvent.click(await craftButton());
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(onToast).toHaveBeenCalledWith({ icon: "/icons/item-stone-axe.png", text: "+1 Stone Axe" }), { timeout: 3000 });
  });

  it("a refusal shows the server's words and the Bag as it is; a failure goes offline", async () => {
    calm(true);
    setup({ "wood-planks": 2, stone: 3 }, { craft: "409" });
    await screen.findByRole("list", { name: "Stone tools and armor" });
    await userEvent.click(card(/Stone Axe/));
    await userEvent.click(await craftButton());
    expect(await screen.findByText("You need 3 more Stone.")).toBeInTheDocument();
    await waitFor(() => expect(within(screen.getByRole("dialog")).getByText("3").className).toContain("text-red-700"));
  });

  it("a failed craft goes offline", async () => {
    calm(true);
    const { onOffline } = setup({ "wood-planks": 2, stone: 3 }, { craft: "fail" });
    await screen.findByRole("list", { name: "Stone tools and armor" });
    await userEvent.click(card(/Stone Axe/));
    await userEvent.click(await craftButton());
    await waitFor(() => expect(onOffline).toHaveBeenCalled());
  });
});

describe("CRAFTUI-6: the Kitchen", () => {
  function kitchen(built: boolean) {
    const bag: Bag = { coal: 1, egg: 1 };
    const dishes = Object.entries(balance.kitchen.recipes).map(([itemId, needs]) => ({ itemId, needs, energy: balance.kitchen.energy }));
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url === "/api/v1/me/kitchen") return Response.json({ built, cost: balance.kitchen.cost, recipes: dishes });
        if (url === "/api/v1/me/inventory") return Response.json({ items: listOf(bag) });
        if (url === "/api/v1/me/kitchen/crafts") return Response.json({ itemId: "scrambled-eggs", items: [{ itemId: "scrambled-eggs", quantity: 1 }], stats: { energy: { current: 90, max: 1000 }, health: { current: 10, max: 10 } } });
        throw new Error(`unexpected ${url}`);
      }),
    );
    function Page() {
      const [items, setItems] = useState<never[] | null>(null);
      return <KitchenScreen items={items} energy={100} onItems={(i) => setItems(i as never[])} onStats={() => {}} onOffline={() => {}} onWalter={() => {}} />;
    }
    render(<Page />);
  }

  it("cooks the same way, in its own words", async () => {
    calm(true);
    kitchen(true);
    expect(screen.getByRole("status")).toHaveTextContent("Warming up the stove…");
    const list = await screen.findByRole("list", { name: "Recipes" });
    expect(within(list).getByRole("img", { name: "1 Coal + 1 Egg + 10 energy = Scrambled Eggs" })).toBeInTheDocument();
    expect(list).toHaveTextContent("Ready to cook");
    expect(within(list).getByRole("img", { name: "1 Coal + 1 Trout + 10 energy = Cooked Fish" })).toBeInTheDocument();
    await userEvent.click(within(list).getByRole("button", { name: /= Coffee/ }));
    expect(screen.getByRole("dialog", { name: "Make Coffee?" })).toHaveTextContent("Drinking it gives +100 energy");
    await userEvent.click(screen.getByRole("button", { name: "Not now" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await userEvent.click(within(list).getByRole("button", { name: /= Scrambled Eggs/ }));
    expect(screen.getByRole("dialog", { name: "Make Scrambled Eggs?" })).toHaveTextContent("Eating it gives +3 health, +100 energy");
    await userEvent.click(screen.getByRole("button", { name: "Cook · 10 energy" }));
    expect(await screen.findByText("You made Scrambled Eggs!")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cook another" })).toBeDisabled();
  });

  it("with none built leads to Walter", async () => {
    kitchen(false);
    expect(await screen.findByText("No kitchen yet.")).toBeInTheDocument();
  });
});

describe("CRAFTUI-7, COOK-2: which fish goes in Cooked Fish", () => {
  const recipe = { itemId: "cooked-fish", needs: { coal: 1, trout: 1 }, energy: 10, swap: { item: "trout", for: ["trout", "puddle-perch"] } };
  async function open(bag: Bag) {
    calm(true);
    const sent: unknown[] = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
      if (url === "/api/v1/me/kitchen") return Response.json({ built: true, cost: {}, recipes: [recipe] });
      if (url === "/api/v1/me/kitchen/crafts") {
        const body = JSON.parse(String(init!.body)) as { with: string };
        sent.push(body);
        bag.coal! -= 1;
        bag[body.with]! -= 1;
        return Response.json({ itemId: "cooked-fish", items: listOf(bag), stats: { energy: { current: 90, max: 1000 }, health: { current: 10, max: 10 } } });
      }
      return Response.json({ items: listOf(bag) });
    }));
    function Page() {
      const [items, setItems] = useState<never[] | null>(null);
      return <KitchenScreen items={items} energy={100} onItems={(i) => setItems(i as never[])} onStats={() => {}} onOffline={() => {}} onWalter={() => {}} />;
    }
    render(<Page />);
    const list = await screen.findByRole("list", { name: "Recipes" });
    return { sent, list, tap: () => userEvent.click(within(list).getByRole("button")) };
  }

  it("shows the one you have most of, and a tap picks the other", async () => {
    const { sent, list, tap } = await open({ coal: 3, trout: 1, "puddle-perch": 4, "clover-carp": 9 });
    expect(within(list).getByRole("img", { name: "1 Coal + 1 Puddle Perch + 10 energy = Cooked Fish" })).toBeInTheDocument();
    await tap();
    const choices = () => within(screen.getByRole("radiogroup", { name: "Which fish?" })).getAllByRole("radio").map((r) => `${r.textContent} ${r.getAttribute("aria-checked")}`);
    expect(choices()).toEqual(["Puddle Perch ×4 true", "Trout ×1 false"]);
    await userEvent.click(screen.getByRole("radio", { name: /Trout/ }));
    expect(choices()).toEqual(["Puddle Perch ×4 false", "Trout ×1 true"]);
    await userEvent.click(screen.getByRole("button", { name: "Cook · 10 energy" }));
    expect(await screen.findByText("You made Cooked Fish!")).toBeInTheDocument();
    // The Trout ran out: another takes a Perch.
    await userEvent.click(screen.getByRole("button", { name: "Cook another" }));
    await waitFor(() => expect(sent).toEqual([{ itemId: "cooked-fish", with: "trout" }, { itemId: "cooked-fish", with: "puddle-perch" }]));
  });

  it("one kind asks nothing", async () => {
    const one = await open({ coal: 1, "puddle-perch": 1 });
    expect(one.list).toHaveTextContent("Ready to cook");
    await one.tap();
    expect(screen.queryByRole("radiogroup")).not.toBeInTheDocument();
  });

  it("none needs a Common fish, whatever else swims in the Bag", async () => {
    const { list } = await open({ coal: 1, "clover-carp": 5, "bloom-bass": 5 });
    expect(list).toHaveTextContent("Needs 1 more Common fish");
  });
});
