import type { SmelterView } from "@shared/types";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { canLoad as canLoadRecipe } from "../src/components/MachinesScreen";
import SmeltersScreen, { SMELTER } from "../src/components/SmeltersScreen";
import { FARM_BANNERS } from "../src/icons";
import { forgetKnown } from "../src/known";
import { PAGES } from "../src/menus";
import { asksForEnergy } from "./helpers/energy";

// Covers docs/ux/smelters.md, and docs/design/smelters.md as the page shows it.

beforeEach(() => forgetKnown());
afterEach(() => vi.unstubAllGlobals());

const empty = (smelter: number): SmelterView => ({ smelter, ore: null, ready: false });
const lit = (smelter: number): SmelterView => ({ smelter, ore: "iron-ore", ready: false });
const done = (smelter: number): SmelterView => ({ smelter, ore: "gold-ore", ready: true });

function setup(smelters: SmelterView[], bag: Record<string, number>, { energy = 500, answer }: { energy?: number; answer?: () => Response } = {}) {
  const posts: [string, unknown][] = [];
  const items = Object.entries(bag).map(([itemId, quantity]) => ({ itemId, quantity }));
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const path = url.replace("/api/v1/me", "");
      if (path === "/inventory") return Response.json({ items });
      if (path === "/smelters") return Response.json({ smelters, nextCost: { stone: 50, gold: 50 } });
      posts.push([path, JSON.parse(String(init!.body))]);
      if (answer) return answer();
      const taking = path === "/smelters/ingots";
      return Response.json({ smelters: smelters.map((s) => (taking ? empty(s.smelter) : lit(s.smelter))), nextCost: {}, count: 2, got: taking ? [{ itemId: "gold-ingot", quantity: 2 }] : [], stats: { energy: { current: 480, max: 1000 }, health: { current: 10, max: 10 } }, items });
    }),
  );
  const spies = { onOffline: vi.fn(), onToast: vi.fn(), onWalter: vi.fn(), onStats: vi.fn() };
  function Page() {
    const [now, setNow] = useState<never[] | null>(null);
    return <SmeltersScreen items={now} energy={energy} onItems={(i) => setNow(i as never[])} {...spies} />;
  }
  render(<Page />);
  return { posts, ...spies };
}
const cards = async () => within(await screen.findByRole("list", { name: "Smelters" })).getAllByRole("listitem");
const all = (name: RegExp) => screen.getByRole("button", { name });

describe("SMELTUI-1: the page", () => {
  it("has its own banner and picture; with none says so and leads to Walter", async () => {
    expect(PAGES.smelters.name).toBe("Smelters");
    expect(FARM_BANNERS.smelters).toBe("/farm/smelters-banner.webp");
    const { onWalter } = setup([], {});
    expect(screen.getByRole("status")).toHaveTextContent("Stoking the fires…");
    expect(await screen.findByText("No smelters yet.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Visit Walter" }));
    expect(onWalter).toHaveBeenCalled();
  });
});

describe("SMELTUI-2: a card for each", () => {
  it("shows what's in it, in a picture and in words, and the one thing to do", async () => {
    const { onWalter } = setup([empty(1), lit(2), done(3)], { coal: 1, "iron-ore": 1 });
    const list = await cards();
    expect(list.map((l) => l.textContent)).toEqual(["Smelter 1EmptyLoad", "Smelter 2Smelting Iron Ore. Ready tomorrow.", "Smelter 3Gold Ingot readyTake"]);
    expect(list.map((l) => l.querySelector("img")!.getAttribute("src"))).toEqual(["empty", "lit", "ready"].map((s) => `/icons/smelter-${s}.png`));
    await userEvent.click(screen.getByRole("button", { name: "Add Smelter" }));
    expect(onWalter).toHaveBeenCalled();
  });

  it("Take takes that one", async () => {
    const { posts } = setup([done(1), done(2)], {});
    await cards();
    await waitFor(() => expect(all(/from Smelter 2/)).toBeEnabled());
    await userEvent.click(all(/from Smelter 2/));
    expect(posts).toEqual([["/smelters/ingots", { smelter: 2 }]]);
  });
});

describe("SMELTUI-3, SMELTUI-4: loading asks which ore", () => {
  it("one smelter", async () => {
    const { posts, onToast } = setup([empty(1)], { coal: 2, "gold-ore": 5 });
    await cards();
    await waitFor(() => expect(all(/Load Smelter 1/)).toBeEnabled());
    await userEvent.click(all(/Load Smelter 1/));
    const sheet = screen.getByRole("dialog", { name: "What do you want to load?" });
    expect(within(sheet).getByRole("img", { name: "1 Gold Ore + 1 Coal + 10 energy = Gold Ingot" })).toBeInTheDocument();
    expect(within(sheet).getAllByRole("img", { name: /=/ }).map((i) => i.getAttribute("aria-label"))).toEqual(["1 Copper Ore + 1 Coal + 10 energy = Copper Ingot", "1 Iron Ore + 1 Coal + 10 energy = Iron Ingot", "1 Gold Ore + 1 Coal + 10 energy = Gold Ingot", "1 Darksteel Ore + 1 Coal + 10 energy = Darksteel Ingot", "1 Mythreal Ore + 1 Coal + 10 energy = Mythreal Ingot", "1 Adamantine Ore + 1 Coal + 10 energy = Adamantine Ingot", "1 Necronium Ore + 1 Coal + 10 energy = Necronium Ingot", "1 Sand + 1 Coal + 10 energy = Glass", "2 Wood Planks + 10 energy = Coal"]);
    expect(within(sheet).getByRole("button", { name: /Iron Ingot/ })).toBeDisabled();
    expect(sheet).toHaveTextContent("You need 2 more Wood Planks.");
    expect(sheet).toHaveTextContent("You need Iron Ore.");
    await userEvent.click(within(sheet).getByRole("button", { name: /Gold Ingot/ }));
    await waitFor(() => expect(posts).toEqual([["/smelters/loads", { ore: "gold-ore", smelter: 1 }]]));
    await waitFor(() => expect(onToast).toHaveBeenCalledWith({ icon: "/icons/smelter-lit.png", text: "Loaded 2 smelters" }));
  });

  it("Load all says how many it can do", async () => {
    const { posts } = setup([empty(1), empty(2), empty(3)], { coal: 2, "iron-ore": 5 });
    await cards();
    await waitFor(() => expect(all(/^Load all/)).toBeEnabled());
    expect(all(/^Load all/)).toHaveTextContent("3 empty");
    await userEvent.click(all(/^Load all/));
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: /Loads 2 of 3 · 20 energy/ }));
    await waitFor(() => expect(posts).toEqual([["/smelters/loads", { ore: "iron-ore", all: true }]]));
  });

  it("Wood Planks needs no Coal", async () => {
    const { posts } = setup([empty(1), empty(2)], { "wood-planks": 5 });
    await cards();
    await waitFor(() => expect(all(/^Load all/)).toBeEnabled());
    await userEvent.click(all(/^Load all/));
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: /Loads 2 of 2 · 20 energy/ }));
    await waitFor(() => expect(posts).toEqual([["/smelters/loads", { ore: "wood-planks", all: true }]]));
  });

  it("canLoad stops at whatever runs out first", () => {
    const canLoad = (ore: string, count: number, items: never[], energy: number) => canLoadRecipe(SMELTER.recipes.find((r) => r.load === ore)!, count, items, energy, 1);
    const bag = [{ itemId: "coal", quantity: 3 }, { itemId: "iron-ore", quantity: 2 }] as never[];
    expect([canLoad("iron-ore", 5, bag, 9), canLoad("iron-ore", 1, bag, 9), canLoad("iron-ore", 5, bag, 1), canLoad("gold-ore", 5, bag, 9)]).toEqual([2, 1, 1, 0]);
  });
});

describe("SMELTUI-3: Take all, and why a button is off", () => {
  it("takes every ready one, with a toast of what came out", async () => {
    const { posts, onToast, onStats } = setup([done(1), done(2)], {});
    await cards();
    await waitFor(() => expect(all(/^Take all/)).toBeEnabled());
    expect(all(/^Take all/)).toHaveTextContent("2 of 2 · 20 energy");
    expect(all(/^Load all/)).toHaveTextContent("None empty");
    await userEvent.click(all(/^Take all/));
    expect(posts).toEqual([["/smelters/ingots", { all: true }]]);
    await waitFor(() => expect(onToast).toHaveBeenCalledWith({ icon: "/icons/item-gold-ingot.png", text: "+2 Gold Ingot" }));
    expect(onStats).toHaveBeenCalled();
  });

  it.each([
    [{}, 50, "Nothing to load"],
    [{ coal: 1, "wood-planks": 1 }, 50, "Nothing to load"],
    [{ coal: 1, "iron-ore": 1 }, 0, "Too tired"],
  ])("%o with %i energy", async (bag, energy, why) => {
    setup([empty(1), done(2)], bag as Record<string, number>, { energy });
    await cards();
    expect(all(/^Load all/)).toHaveTextContent(why);
    if (energy > 0) return void expect(all(/^Load all/)).toBeDisabled();
    expect(all(/^Take all/)).toHaveTextContent("Too tired");
    for (const name of [/^Load all/, /^Take all/, /^Take the/]) await asksForEnergy(all(name), 10); // DS-20
  });

  it("a refusal shows the server's words; a failure goes offline", async () => {
    setup([done(1)], {}, { answer: () => Response.json({ error: { code: "not_ready", message: "Nothing is ready yet." } }, { status: 409 }) });
    await cards();
    await waitFor(() => expect(all(/^Take all/)).toBeEnabled());
    await userEvent.click(all(/^Take all/));
    expect(await screen.findByText("Nothing is ready yet.")).toBeInTheDocument();
  });
  it("a failure goes offline", async () => {
    const { onOffline } = setup([done(1)], {}, { answer: () => new Response("", { status: 500 }) });
    await cards();
    await waitFor(() => expect(all(/^Take all/)).toBeEnabled());
    await userEvent.click(all(/^Take all/));
    await waitFor(() => expect(onOffline).toHaveBeenCalled());
  });
});
