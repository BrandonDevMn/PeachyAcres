import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DEFAULT_AVATAR, clothesFor } from "@shared/avatar";
import { afterEach, describe, expect, it, vi } from "vitest";
import { OutfitContext } from "../src/components/AvatarScenes";
import TaylorScreen from "../src/components/TaylorScreen";
import { PAGES } from "../src/menus";
import { TAYLOR } from "../src/taylor";

// Covers docs/design/town.md, as Seams Right shows it.

afterEach(() => vi.unstubAllGlobals());

const CORE = clothesFor("sprong").map((w) => w.id as string);
type Bag = Record<string, number>;
const listOf = (bag: Bag) => Object.entries(bag).filter(([, n]) => n > 0).map(([itemId, quantity]) => ({ itemId, quantity }));
function shop(start: Bag, { wears = DEFAULT_AVATAR, refuse = false, down = false } = {}) {
  const bag = { "plaid-shirt": 1, overalls: 1, boots: 1, ...start };
  const bought: string[] = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    if (down) throw new TypeError("offline");
    if (url.endsWith("/purchases")) {
      const { itemId } = JSON.parse(String(init!.body)) as { itemId: string };
      bought.push(itemId);
      if (refuse) return Response.json({ error: { code: "not_enough_gold", message: "Not enough Peachies." } }, { status: 409 });
      Object.assign(bag, { [itemId]: ((bag as Bag)[itemId] ?? 0) + 1, gold: (bag as Bag).gold! - 250 });
      return Response.json({ itemId, quantity: 1, goldSpent: 250, items: listOf(bag) });
    }
    if (url.endsWith("/me/taylor")) return Response.json({ prices: [], stock: CORE.map((itemId) => ({ itemId, price: 250 })) });
    return Response.json({ items: listOf(bag) });
  }));
  const spies = { onOffline: vi.fn(), onToast: vi.fn(), onItems: vi.fn() };
  render(
    <OutfitContext.Provider value={wears}>
      <TaylorScreen {...spies} random={() => 0} />
    </OutfitContext.Provider>,
  );
  return { bought, ...spies };
}
const says = () => screen.findByTestId("taylor-says");
const press = (name: string | RegExp) => userEvent.click(screen.getByRole("button", { name }));
const names = () => within(screen.getByRole("list", { name: "For sale" })).getAllByRole("listitem").map((l) => l.querySelector("p")!.textContent);

describe("TOWN-8: Seams Right", () => {
  it("has every Core piece in the Wardrobe's sections, says what you have, and has a Sell button (TOWNUI-3)", async () => {
    expect(PAGES.taylor).toMatchObject({ name: "Seams Right", tagline: "Clothier" });
    shop({ gold: 1000 });
    expect(await says()).toHaveTextContent("Hello, sunshine! Let's get you dressed to impress yourself.");
    let all = 0;
    for (const [section, n] of [["Headwear", 6], ["Shirts", 14], ["Pants", 9], ["Shoes", 10], ["Extras", 3]] as const) {
      await press(section);
      expect(names(), section).toHaveLength(n);
      all += n;
    }
    expect(all).toBe(42);
    await press("Shirts");
    expect(screen.getByRole("button", { name: "Buy another Plaid Shirt for 250 Peachies" }).closest("li")).toHaveTextContent("You have 1");
    for (const b of within(screen.getByRole("list", { name: "For sale" })).getAllByRole("button")) expect(b.className).toContain("min-h-11 min-w-11");
    expect(screen.getByRole("button", { name: "Sell to Taylor" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("tab", { name: "Talk" }));
    expect(screen.getByText(/buttons are jacket seeds/)).toBeInTheDocument();
  });

  it("TOWN-6: buying one, then another, then with too few Peachies", async () => {
    const { bought, onToast, onItems } = shop({ gold: 500 });
    await says();
    await press("Buy Rain Hat for 250 Peachies");
    expect(await says()).toHaveTextContent(TAYLOR.sold);
    expect(onToast).toHaveBeenCalledWith({ icon: "/avatar/headwear/rain-hat-icon.webp", text: "+1 Rain Hat" });
    expect(onItems).toHaveBeenLastCalledWith(expect.arrayContaining([{ itemId: "rain-hat", quantity: 1 }]));
    await press("Buy another Rain Hat for 250 Peachies");
    await waitFor(async () => expect(await says()).toHaveTextContent(TAYLOR.hadIt));
    await press("Buy another Rain Hat for 250 Peachies");
    expect(await says()).toHaveTextContent(TAYLOR.short);
    expect(bought).toEqual(["rain-hat", "rain-hat"]);
  });

  it("TOWN-6: the last piece, and every visit after", async () => {
    const most = Object.fromEntries(CORE.filter((id) => id !== "goggles").map((id) => [id, 1]));
    shop({ ...most, gold: 250 });
    expect(await says()).toHaveTextContent(TAYLOR.greetings[0]);
    await press("Buy Goggles for 250 Peachies");
    await waitFor(async () => expect(await says()).toHaveTextContent(TAYLOR.hasAll));
    cleanup();
    shop({ ...most, goggles: 1 });
    expect(await says()).toHaveTextContent(TAYLOR.hasAll);
  });

  it("TOWN-6: walking in wearing something from the shop", async () => {
    shop({ "rain-hat": 1 }, { wears: { ...DEFAULT_AVATAR, headwear: "rain-hat" } });
    expect(await says()).toHaveTextContent(TAYLOR.wearing);
    cleanup();
    shop({ "jack-o-lantern": 1 }, { wears: { ...DEFAULT_AVATAR, headwear: "jack-o-lantern" } });
    expect(await says()).toHaveTextContent(TAYLOR.greetings[0]);
  });

  it("a sale the server refuses gives nothing, and no connection shows the offline screen", async () => {
    const { onToast } = shop({ gold: 250 }, { refuse: true });
    await says();
    await press("Buy Goggles for 250 Peachies");
    await waitFor(async () => expect(await says()).toHaveTextContent(TAYLOR.short));
    expect(onToast).not.toHaveBeenCalled();
    cleanup();
    const { onOffline } = shop({}, { down: true });
    expect(screen.getByRole("status")).toHaveTextContent("Opening the shop…");
    await waitFor(() => expect(onOffline).toHaveBeenCalled());
  });
});
