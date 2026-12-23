import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "../src/App";
import InventoryGrid from "../src/components/InventoryGrid";
import MerchantScreen from "../src/components/MerchantScreen";
import QuantityPicker from "../src/components/QuantityPicker";
import SettingsScreen from "../src/components/SettingsScreen";
import { CATEGORY_NAME, buyerOf, categoryOf, originOf } from "../src/itemInfo";
import { GILL_NETTER, PETUNIA_POTTS, ROCKY_RHODES } from "../src/merchants";
import { ITEMS } from "@shared/items";
import { openPlace, openTab } from "./helpers/nav";

// Covers docs/ux/town-screens.md and docs/ux/bag-and-you.md.

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));

afterEach(() => vi.unstubAllGlobals());

type Item = { itemId: string; quantity: number };

function shopServer(items: Item[], { prices = [{ itemId: "trout", price: 5 }], stock = [] as { itemId: string; price: number }[], failShop = false } = {}) {
  const sales: unknown[] = [];
  let backpack = items;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      if (url === "/api/v1/me/inventory") return Response.json({ items: backpack });
      if (/^\/api\/v1\/me\/(gill|rocky|petunia)$/.test(url)) return failShop ? new Response("", { status: 500 }) : Response.json({ prices, stock });
      if (url.endsWith("/sales")) {
        const body = JSON.parse(String(init!.body)) as Item;
        sales.push(body);
        backpack = backpack.map((i) => (i.itemId === body.itemId ? { ...i, quantity: i.quantity - body.quantity } : i)).filter((i) => i.quantity > 0);
        return Response.json({ ...body, goldEarned: 5 * body.quantity, items: backpack }, { status: 201 });
      }
      throw new Error(`unexpected ${url}`);
    }),
  );
  return sales;
}

describe("TOWNUI-2: the shops lead with their person", () => {
  it.each([GILL_NETTER, ROCKY_RHODES, PETUNIA_POTTS])("$name: portrait, name, what they do, the bubble, Sell", async (merchant) => {
    shopServer([], { prices: [], stock: [] });
    render(<MerchantScreen merchant={merchant} onOffline={() => {}} random={() => 0} />);
    const card = screen.getByTestId("person-card");
    expect(within(card).getByRole("img", { name: merchant.name })).toHaveAttribute("src", `/icons/person-${merchant.portrait}.png`);
    expect(card).toHaveTextContent(merchant.tagline);
    expect(within(card).getByTestId("merchant-says")).toHaveTextContent(merchant.greetings[0]!);
    await openTab("Sell");
    expect(await screen.findByText(merchant.empty)).toBeVisible();
  });

  it("Petunia with nothing for sale says so", async () => {
    shopServer([], { prices: [], stock: [] });
    render(<MerchantScreen merchant={PETUNIA_POTTS} onOffline={() => {}} />);
    expect(await screen.findByText("Nothing for sale this season.")).toBeInTheDocument();
  });

  it("the taglines match Peachyville's rows", () => {
    expect([GILL_NETTER, ROCKY_RHODES, PETUNIA_POTTS].map((m) => m.tagline)).toEqual([
      "Buys anything with fins",
      "Buys stone and jewels",
      "Sells seeds, buys crops",
    ]);
  });
});

describe("TOWNUI-4: choosing how many", () => {
  it("stays between 1 and what you carry; All jumps to the top; the sale sends that number", async () => {
    const sales = shopServer([{ itemId: "trout", quantity: 3 }]);
    render(<MerchantScreen merchant={GILL_NETTER} onOffline={() => {}} />);
    await openTab("Sell");
    const row = within(await screen.findByRole("list", { name: "Your fish" })).getByRole("listitem");
    const fewer = within(row).getByRole("button", { name: "Fewer Trout" });
    const more = within(row).getByRole("button", { name: "More Trout" });
    expect(fewer).toBeDisabled();
    await userEvent.click(more);
    expect(within(row).getByLabelText("2 Trout")).toBeInTheDocument();
    expect(within(row).getByRole("button", { name: "Sell 2 for 10 Peachies" })).toBeInTheDocument();
    await userEvent.click(within(row).getByRole("button", { name: "All Trout" }));
    expect(more).toBeDisabled();
    expect(within(row).getByRole("button", { name: "All Trout" })).toBeDisabled();
    await userEvent.click(fewer);
    await userEvent.click(within(row).getByRole("button", { name: "Sell 2 for 10 Peachies" }));
    await waitFor(() => expect(sales).toEqual([{ itemId: "trout", quantity: 2 }]));
    // One left: the number starts again at 1.
    await waitFor(() => expect(screen.getByRole("button", { name: "Sell 1 for 5 Peachies" })).toBeInTheDocument());
  });

  it("the picker on its own", async () => {
    const onChange = vi.fn();
    render(<QuantityPicker value={5} max={5} name="Stone" onChange={onChange} />);
    expect(screen.getByRole("button", { name: "More Stone" })).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "Fewer Stone" }));
    expect(onChange).toHaveBeenCalledWith(4);
  });
});

describe("TOWNUI-5: after a trade", () => {
  it("the toast, the HUD's Peachies and the catchphrase", async () => {
    const stats = { energy: { current: 100, max: 100 }, health: { current: 10, max: 10 } };
    let backpack: Item[] = [
      { itemId: "gold", quantity: 10 },
      { itemId: "trout", quantity: 1 },
    ];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url === "/api/v1/me") return Response.json({ signedIn: true });
        if (url === "/api/v1/me/character") return Response.json({ character: { userName: "SunnyPeach42", iconId: "fox", stats } });
        if (url === "/api/v1/me/farm") return Response.json({ farm: { name: "Bramble Farm", iconId: "cottage" } });
        if (url === "/api/v1/health") return Response.json({ ok: true, db: true });
        if (url === "/api/v1/me/inventory") return Response.json({ items: backpack });
        if (url === "/api/v1/me/field") return Response.json({ slots: [] });
        if (url === "/api/v1/me/gill") return Response.json({ prices: [{ itemId: "trout", price: 5 }] });
        if (url === "/api/v1/me/gill/sales") {
          backpack = [{ itemId: "gold", quantity: 15 }];
          return Response.json({ itemId: "trout", quantity: 1, goldEarned: 5, items: backpack }, { status: 201 });
        }
        throw new Error(`unexpected ${url}`);
      }),
    );
    render(<App />);
    await screen.findByRole("heading", { name: "Welcome" });
    await openPlace(/Off the Hook/);
    await openTab("Sell");
    await userEvent.click(await screen.findByRole("button", { name: "Sell 1 for 5 Peachies" }));
    expect(await screen.findByTestId("toast")).toHaveTextContent("+5 Peachies");
    expect(within(screen.getByRole("contentinfo")).getByTestId("hud-gold")).toHaveAccessibleName("15 gold");
    expect(screen.getByTestId("merchant-says")).toHaveTextContent(GILL_NETTER.catchphrase);
    expect(screen.queryByText(/You have \d+ Peachies/)).not.toBeInTheDocument();
  });
});

const BAG: Item[] = [
  { itemId: "gold", quantity: 40 },
  { itemId: "fishing-pole", quantity: 1 },
  { itemId: "trout", quantity: 2 },
  { itemId: "bloom-bass", quantity: 1 },
  { itemId: "strawberry", quantity: 4 },
];

describe("BAG-3: categories", () => {
  it("only the ones with something show; they filter; Peachies is not a tile", async () => {
    shopServer(BAG);
    render(<InventoryGrid onOffline={() => {}} />);
    const chips = within(await screen.findByRole("group", { name: "Categories" })).getAllByRole("button");
    expect(chips.map((c) => c.textContent)).toEqual(["All", "Tools", "Fish", "Crops"]);
    expect(chips[0]).toHaveAttribute("aria-pressed", "true");
    const names = () => within(screen.getByRole("list", { name: "Your items" })).getAllByRole("button").map((b) => b.getAttribute("aria-label"));
    expect(names()).toEqual(["Wooden Fishing pole, 1", "Trout, 2", "Bloom Bass, 1", "Strawberry, 4"]);
    await userEvent.click(chips[2]!);
    expect(names()).toEqual(["Trout, 2", "Bloom Bass, 1"]);
    expect(chips[2]).toHaveAttribute("aria-pressed", "true");
  });

  it("a backpack of only Peachies is empty", async () => {
    shopServer([{ itemId: "gold", quantity: 40 }]);
    render(<InventoryGrid onOffline={() => {}} />);
    expect(await screen.findByText("Your backpack is empty.")).toBeInTheDocument();
  });

  it("ITEM-5: every item has a category and a line about where it comes from", () => {
    expect(categoryOf("gold")).toBeNull();
    const lines = Object.fromEntries(ITEMS.filter((i) => i.id !== "gold").map((i) => [i.id, [CATEGORY_NAME[categoryOf(i.id)!], originOf(i.id)]]));
    expect(lines).toEqual({
      "fishing-pole": ["Tools", "From Gill Netter"],
      "stone-fishing-pole": ["Tools", "From Gill Netter, or made at your workbench"],
      "iron-fishing-pole": ["Tools", "From Gill Netter, or made at your workbench"],
      "gold-fishing-pole": ["Tools", "From Gill Netter, or made at your workbench"],
      "diamond-fishing-pole": ["Tools", "From Gill Netter"],
      trout: ["Fish", "Caught at every season's pond"],
      "bloom-bass": ["Fish", "Caught at Puddlewick Pond in Spring, from stage 3-1"],
      "iron-ingot": ["Stone and jewels", "Smelted from Iron Ore. Makes tools at your workbench"], // docs/design/smelters.md
      "gold-ingot": ["Stone and jewels", "Smelted from Gold Ore. Makes tools at your workbench"],
      "sunburn-trout": ["Fish", "Caught at Sizzlewater Pond in Summer, from stage 3-1"],
      "pumpkin-perch": ["Fish", "Caught at Tumbleleaf Pond in Fall, from stage 3-1"],
      "frostbite-flounder": ["Fish", "Caught at Shiverdeep Pond in Winter, from stage 3-1"],
      pickaxe: ["Tools", "From Rocky Rhodes"],
      "stone-pickaxe": ["Tools", "From Rocky Rhodes, or made at your workbench"],
      "iron-pickaxe": ["Tools", "From Rocky Rhodes, or made at your workbench"],
      "gold-pickaxe": ["Tools", "From Rocky Rhodes, or made at your workbench"],
      "diamond-pickaxe": ["Tools", "From Rocky Rhodes"],
      stone: ["Stone and jewels", "Found in every season's tunnel"],
      coal: ["Stone and jewels", "Found in every season's tunnel, from stage 1-5, or smelted from Oak Wood"],
      "iron-ore": ["Stone and jewels", "Found in every season's tunnel, from stage 2-1"],
      "gold-ore": ["Stone and jewels", "Found in every season's tunnel, from stage 2-5"],
      "uncut-diamond": ["Stone and jewels", "Found in every season's tunnel, from stage 3-5"],
      "uncut-bloomstone": ["Stone and jewels", "Found in Sproutstone Tunnel in Spring, from stage 3-1"],
      "uncut-sunburst-ruby": ["Stone and jewels", "Found in Sizzlepeak Tunnel in Summer, from stage 3-1"],
      "uncut-amberleaf": ["Stone and jewels", "Found in Crumblebrook Tunnel in Fall, from stage 3-1"],
      "uncut-frost-sapphire": ["Stone and jewels", "Found in Shiverrock Tunnel in Winter, from stage 3-1"],
      ...Object.fromEntries(["bloomstone", "sunburst-ruby", "amberleaf", "frost-sapphire"].map((id) => [id, ["Stone and jewels", expect.stringMatching(/^A cut jewel\..*nobody buys these for now$/)]])),
      "watering-can": ["Tools", "From Petunia Potts"],
      "stone-watering-can": ["Tools", "From Petunia Potts, or made at your workbench"],
      "iron-watering-can": ["Tools", "From Petunia Potts, or made at your workbench"],
      "gold-watering-can": ["Tools", "From Petunia Potts, or made at your workbench"],
      "diamond-watering-can": ["Tools", "From Petunia Potts"],
      "strawberry-seeds": ["Seeds", "Petunia sells these in Spring"],
      axe: ["Tools", "From Walter Wall"],
      "stone-axe": ["Tools", "From Walter Wall, or made at your workbench"],
      "iron-axe": ["Tools", "From Walter Wall, or made at your workbench"],
      "gold-axe": ["Tools", "From Walter Wall, or made at your workbench"],
      "diamond-axe": ["Tools", "From Walter Wall"],
      sword: ["Tools", "From Marnie Trinkett"], // docs/design/town.md
      "stone-sword": ["Tools", "From Marnie Trinkett, or made at your workbench"],
      "iron-sword": ["Tools", "From Marnie Trinkett, or made at your workbench"],
      "gold-sword": ["Tools", "From Marnie Trinkett, or made at your workbench"],
      "diamond-sword": ["Tools", "From Marnie Trinkett"],
      "oak-wood": ["Wood and finds", "Found in every season's woodland"],
      "fairy-truffle": ["Wood and finds", "Found in Blossomwood Grove in Spring, from stage 3-1"],
      "golden-honeycomb": ["Wood and finds", "Found in Sizzleleaf Forest in Summer, from stage 3-1"],
      "royal-acorn": ["Wood and finds", "Found in Tumbletwig Woods in Fall, from stage 3-1"],
      "frostcap-mushroom": ["Wood and finds", "Found in Shiverpine Forest in Winter, from stage 3-1"],
      bone: ["Keepsakes", "From Rattlebones in the tunnels"],
      "serpent-scale": ["Keepsakes", "From the Pond Serpent at the ponds"],
      "tuft-of-fur": ["Keepsakes", "From Sasquatch in the woods"],
      // docs/design/animals.md.
      "milk-pail": ["Tools", "From Daisy Grazer"],
      "stone-milk-pail": ["Tools", "From Daisy Grazer, or made at your workbench"],
      "iron-milk-pail": ["Tools", "From Daisy Grazer, or made at your workbench"],
      "gold-milk-pail": ["Tools", "From Daisy Grazer, or made at your workbench"],
      "diamond-milk-pail": ["Tools", "From Daisy Grazer"],
      feed: ["Animals", "Daisy Grazer sells it. 1 fills a trough"],
      milk: ["Animals", "From your cows. Drink it, or use it in your creamery. Daisy Grazer buys it"],
      egg: ["Animals", "From your chickens. Daisy Grazer buys it"], // docs/design/animals.md
      "scrambled-eggs": ["Food", "Cooked in your kitchen"], // docs/design/kitchen.md
      "cooked-fish": ["Food", "Cooked in your kitchen"],
      coffee: ["Food", "Brewed in your kitchen"],
      honey: ["Food", "Found in every season's woodland, from stage 2-1. Makes Yogurt in your creamery"], // GATHER-5
      mayonnaise: ["Food", "Made in your creamery. Can't be eaten on its own"],
      cheese: ["Food", "Made in your creamery"],
      yogurt: ["Food", "Made in your creamery"],
      "thistle-seeds": ["Seeds", "Petunia sells these in Spring, Summer and Fall"],
      thistle: ["Crops", "Grows in Spring, Summer and Fall"],
      "peach-seeds": ["Seeds", "Petunia sells these in Summer"],
      "pumpkin-seeds": ["Seeds", "Petunia sells these in Fall"],
      "coffee-seeds": ["Seeds", "Petunia sells these in Spring, Summer and Fall"],
      strawberry: ["Crops", "Grows in Spring"],
      peach: ["Crops", "Grows in Summer"],
      pumpkin: ["Crops", "Grows in Fall"],
      "coffee-beans": ["Crops", "Grows in Spring, Summer and Fall"],
    });
    expect([buyerOf("trout"), buyerOf("stone"), buyerOf("peach"), buyerOf("pickaxe"), buyerOf("peach-seeds")]).toEqual(["gill", "rocky", "petunia", null, null]);
    expect([buyerOf("oak-wood"), buyerOf("royal-acorn"), buyerOf("axe")]).toEqual(["walter", "walter", null]);
    expect(["milk", "mayonnaise", "cheese", "yogurt", "honey", "thistle"].map((id) => buyerOf(id as never))).toEqual(["daisy", "daisy", "daisy", null, null, "petunia"]);
    expect(buyerOf("bone")).toBe("marnie"); // docs/design/town.md
  });
});

describe("BAG-4: an item's sheet", () => {
  it("its facts, the buyer's price and a button to that shop", async () => {
    shopServer(BAG, { prices: [{ itemId: "bloom-bass", price: 20 }] });
    const onGo = vi.fn();
    render(<InventoryGrid onOffline={() => {}} onGo={onGo} />);
    await userEvent.click(await screen.findByRole("button", { name: "Bloom Bass, 1" }));
    const sheet = screen.getByRole("dialog", { name: "Bloom Bass ×1" });
    expect(sheet).toHaveTextContent("Fish");
    expect(within(sheet).getByTestId("item-origin")).toHaveTextContent("Caught at Puddlewick Pond in Spring, from stage 3-1");
    await waitFor(() => expect(within(sheet).getByTestId("item-price")).toHaveTextContent("Gill pays 20 Peachies each"));
    await userEvent.click(within(sheet).getByRole("button", { name: "Sell at Gill's" }));
    expect(onGo).toHaveBeenCalledWith("gill");
  });

  it("tools have no price; a failed price read leaves it out; Close closes", async () => {
    shopServer(BAG, { failShop: true });
    render(<InventoryGrid onOffline={() => {}} onGo={() => {}} />);
    await userEvent.click(await screen.findByRole("button", { name: "Wooden Fishing pole, 1" }));
    let sheet = screen.getByRole("dialog");
    expect(sheet).toHaveTextContent("From Gill Netter");
    expect(within(sheet).queryByTestId("item-price")).not.toBeInTheDocument();
    await userEvent.click(within(sheet).getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await userEvent.click(screen.getByRole("button", { name: "Trout, 2" }));
    sheet = screen.getByRole("dialog");
    await waitFor(() => expect(within(sheet).queryByTestId("item-price")).not.toBeInTheDocument());
    expect(within(sheet).queryByRole("button", { name: /Sell at/ })).not.toBeInTheDocument();
  });

  it("a shop that doesn't list the item shows no price", async () => {
    shopServer(BAG, { prices: [] });
    render(<InventoryGrid onOffline={() => {}} />);
    await userEvent.click(await screen.findByRole("button", { name: "Strawberry, 4" }));
    await waitFor(() => expect(within(screen.getByRole("dialog")).queryByTestId("item-price")).not.toBeInTheDocument());
  });
});

describe("BAG-6, BAG-7: you", () => {
  it("Profile opens with the character card", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url === "/api/v1/me") return Response.json({ signedIn: true });
        if (url === "/api/v1/me/character")
          return Response.json({ character: { userName: "SunnyPeach42", iconId: "fox", date: { dayCount: 41, year: 1, month: "soomer", day: 12 } } });
        if (url === "/api/v1/me/farm") return Response.json({ farm: { name: "Bramble Farm", iconId: "swamp-hut" } });
        if (url === "/api/v1/health") return Response.json({ ok: true, db: true });
        if (url === "/api/v1/me/inventory") return Response.json({ items: [] });
        if (url === "/api/v1/me/field") return Response.json({ slots: [] });
        throw new Error(`unexpected ${url}`);
      }),
    );
    render(<App />);
    await screen.findByRole("heading", { name: "Welcome" });
    await openPlace("Profile");
    const card = screen.getByTestId("character-card");
    expect(card).toHaveTextContent("SunnyPeach42");
    // BAG-6: the farm's name and day count are on the farm page now (FARMUI-1).
    expect(card).not.toHaveTextContent("Bramble Farm");
    expect([...card.querySelectorAll("img")].map((i) => i.getAttribute("src"))).toEqual(["/icons/character-fox.png"]);
    expect(card).toContainElement(screen.getByRole("button", { name: "Change your name" }));
  });

  it("ACCOUNT-9: Settings: About, then Account with the delete line", () => {
    render(<SettingsScreen names={{ farmer: "Wren", farm: "farmton" }} onFarmers={() => {}} onInfo={() => {}} onDeleted={() => {}} onOffline={() => {}} />);
    expect(screen.getAllByRole("heading").map((h) => h.textContent)).toEqual(["About", "Account"]);
    expect(screen.getByRole("button", { name: "Delete this farmer" })).toHaveAccessibleDescription("Erases this farmer, their farm and backpack. Your other farmers stay.");
  });
});

describe("FE-11: tap targets", () => {
  it("every shop and Bag button is at least 44 x 44", async () => {
    shopServer(BAG, { prices: [{ itemId: "trout", price: 5 }], stock: [{ itemId: "strawberry-seeds", price: 10 }] });
    const { unmount } = render(<MerchantScreen merchant={PETUNIA_POTTS} onOffline={() => {}} />);
    await screen.findByRole("list", { name: "For sale" });
    for (const b of [...screen.getAllByRole("button", { hidden: true }), ...screen.getAllByRole("tab")]) {
      expect(b.className).toContain("min-h-11");
      expect(b.className).toContain("min-w-11");
    }
    unmount();
    render(<InventoryGrid onOffline={() => {}} />);
    await screen.findByRole("list", { name: "Your items" });
    for (const b of screen.getAllByRole("button")) expect(b.className).toContain("min-h-11");
  });
});
