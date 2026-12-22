import { balance } from "@shared/balance";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../src/App";
import WorkbenchScreen from "../src/components/WorkbenchScreen";
import { FARM_BANNERS } from "../src/icons";
import { forgetKnown } from "../src/known";
import { openPlace } from "./helpers/nav";

// Covers docs/ux/workbench.md, and docs/design/crafting.md as the page shows it.

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));
beforeEach(() => forgetKnown());
afterEach(() => vi.unstubAllGlobals());

const recipes = Object.entries(balance.crafting.recipes).map(([itemId, needs]) => ({ itemId, needs, energy: 10 }));
type Bag = Record<string, number>;
const listOf = (bag: Bag) => Object.entries(bag).filter(([, n]) => n > 0).map(([itemId, quantity]) => ({ itemId, quantity })) as never[];
const calm = (yes: boolean) => vi.stubGlobal("matchMedia", (q: string) => ({ matches: yes && q.includes("reduce"), media: q, addEventListener() {}, removeEventListener() {} }));

function setup(bag: Bag, { built = true, energy = 100, craft = "ok" as "ok" | "409" | "fail" } = {}) {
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
      return Response.json({ itemId, items: listOf(bag), stats: { energy: { current: left, max: 100 }, health: { current: 10, max: 10 } }, tools: [] });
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
const card = (name: RegExp) => within(screen.getByRole("list", { name: "Recipes" })).getByRole("button", { name });
const craftButton = async () => {
  const button = screen.getByRole("button", { name: "Craft · 10 energy" });
  await waitFor(() => expect(button).toBeEnabled());
  return button;
};

describe("CRAFTUI-1: the Workbench page", () => {
  it("is a tile in Your farm, making nine, with its own banner", async () => {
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
    await screen.findByRole("heading", { name: "Welcome" });
    await openPlace("Workbench");
    expect(await screen.findByRole("list", { name: "Recipes" })).toBeInTheDocument();
    expect(screen.getByTestId("location-banner").querySelector("img")).toHaveAttribute("src", FARM_BANNERS.workbench);
    await userEvent.click(screen.getByRole("button", { name: "Open places" }));
    expect(within(screen.getByRole("region", { name: "Your farm" })).getAllByRole("button")).toHaveLength(9);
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
    render(<WorkbenchScreen items={[]} energy={100} onItems={() => {}} onStats={() => {}} onOffline={onOffline} onWalter={() => {}} />);
    await waitFor(() => expect(onOffline).toHaveBeenCalled());
  });
});

describe("CRAFTUI-2, CRAFTUI-3: the recipes", () => {
  it("six cards, each saying in words whether it can be made", async () => {
    setup({ "oak-wood": 2, stone: 2 });
    const list = await screen.findByRole("list", { name: "Recipes" });
    expect(within(list).getAllByRole("button").map((b) => b.textContent)).toEqual([
      "Stone Fishing poleNeeds 2 more Oak Wood",
      "Stone PickaxeNeeds 1 more Stone",
      "Stone AxeNeeds 1 more Stone",
      "Stone Watering canNeeds 2 more Stone",
      "Stone SwordReady to craft",
      "Stone Milk pailReady to craft",
    ]);
  });

  it("a card opens its ingredients, have and need, and what the tool does", async () => {
    setup({ stone: 2 });
    await screen.findByRole("list", { name: "Recipes" });
    await userEvent.click(card(/Stone Pickaxe/));
    const sheet = screen.getByRole("dialog", { name: "Stone Pickaxe" });
    expect(within(within(sheet).getByRole("list", { name: "Ingredients" })).getAllByRole("listitem").map((l) => l.textContent)).toEqual(["Oak Wood0 / 2", "Stone2 / 3"]);
    expect(sheet).toHaveTextContent("lasts 150 uses");
    expect(within(sheet).getByRole("button", { name: "Craft · 10 energy" })).toBeDisabled();
    expect(sheet).toHaveTextContent("You need 2 more Oak Wood and 1 more Stone.");
    await userEvent.click(within(sheet).getByRole("button", { name: "Not now" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("too tired says how much energy", async () => {
    setup({ "oak-wood": 9, stone: 9 }, { energy: 4 });
    await screen.findByRole("list", { name: "Recipes" });
    expect(card(/Stone Axe/)).toHaveTextContent("Needs 10 energy");
  });
});

describe("CRAFTUI-4, CRAFTUI-5: making one", () => {
  it("plays the scene, a tap skips it, then the tool, and another until something runs out", async () => {
    calm(false);
    setup({ "oak-wood": 4, stone: 6 });
    await screen.findByRole("list", { name: "Recipes" });
    await userEvent.click(card(/Stone Pickaxe/));
    await userEvent.click(await craftButton());
    expect(screen.getByRole("dialog", { name: "Making a Stone Pickaxe…" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Skip" }));
    expect(await screen.findByRole("dialog", { name: "You made a Stone Pickaxe!" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Craft another" }));
    fireEvent.click(screen.getByRole("button", { name: "Skip" }));
    expect(await screen.findByText("You need 2 more Oak Wood and 3 more Stone for another.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Craft another" })).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "Done" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(card(/Stone Pickaxe/)).toHaveTextContent("Needs 2 more Oak Wood and 3 more Stone");
  });

  it("Reduce Motion: the tool shows at once", async () => {
    calm(true);
    setup({ "oak-wood": 2, stone: 3 });
    await screen.findByRole("list", { name: "Recipes" });
    await userEvent.click(card(/Stone Axe/));
    await userEvent.click(await craftButton());
    expect(await screen.findByText("You made a Stone Axe!", {}, { timeout: 500 })).toBeInTheDocument();
  });

  it("closed before it's done, a toast says it", async () => {
    calm(false);
    const { onToast } = setup({ "oak-wood": 2, stone: 3 });
    await screen.findByRole("list", { name: "Recipes" });
    await userEvent.click(card(/Stone Axe/));
    await userEvent.click(await craftButton());
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(onToast).toHaveBeenCalledWith({ icon: "/icons/item-stone-axe.png", text: "+1 Stone Axe" }), { timeout: 3000 });
  });

  it("a refusal shows the server's words and the Bag as it is; a failure goes offline", async () => {
    calm(true);
    setup({ "oak-wood": 2, stone: 3 }, { craft: "409" });
    await screen.findByRole("list", { name: "Recipes" });
    await userEvent.click(card(/Stone Axe/));
    await userEvent.click(await craftButton());
    expect(await screen.findByText("You need 3 more Stone.")).toBeInTheDocument();
    expect(await screen.findByLabelText("You have 0 of 3")).toBeInTheDocument();
  });

  it("a failed craft goes offline", async () => {
    calm(true);
    const { onOffline } = setup({ "oak-wood": 2, stone: 3 }, { craft: "fail" });
    await screen.findByRole("list", { name: "Recipes" });
    await userEvent.click(card(/Stone Axe/));
    await userEvent.click(await craftButton());
    await waitFor(() => expect(onOffline).toHaveBeenCalled());
  });
});
