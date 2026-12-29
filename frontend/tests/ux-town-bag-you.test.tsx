import { RUNES } from "@shared/magic";
import { FISH_SETS, FISH_SET_IDS, RARITIES } from "@shared/fish";
import { RARITY_NAME } from "../src/rarity";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "../src/App";
import BagScreen from "../src/components/BagScreen";
import MerchantScreen from "../src/components/MerchantScreen";
import { buyerOf } from "@shared/selling";
import QuantityPicker from "../src/components/QuantityPicker";
import SettingsScreen from "../src/components/SettingsScreen";
import { CATEGORY_NAME, categoryOf, originOf } from "../src/itemInfo";
import { GILL_NETTER, PETUNIA_POTTS, ROCKY_RHODES } from "../src/merchants";
import { CLOTHES } from "@shared/avatar";
import { ITEMS } from "@shared/items";
import { openPlace, openTab } from "./helpers/nav";

// Covers docs/ux/town-screens.md and docs/ux/bag-and-you.md.

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));

afterEach(() => vi.unstubAllGlobals());

type Item = { itemId: string; quantity: number };

function shopServer(items: Item[], { prices = [{ itemId: "trout", price: 10 }], stock = [] as { itemId: string; price: number }[], failShop = false } = {}) {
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
  it.each([GILL_NETTER, ROCKY_RHODES, PETUNIA_POTTS])("$name: name, what they do, the bubble, and Sell under them", async (merchant) => {
    shopServer([], { prices: [], stock: [] });
    render(<MerchantScreen merchant={merchant} onOffline={() => {}} random={() => 0} />);
    const card = screen.getByTestId("person-card");
    expect(card).toHaveTextContent(merchant.name);
    expect(card).toHaveTextContent(merchant.tagline);
    expect(within(card).getByTestId("merchant-says")).toHaveTextContent(merchant.greetings[0]!);
    expect(await screen.findByRole("button", { name: `Sell to ${merchant.name.split(" ")[0]}` })).toBeVisible();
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
        if (url === "/api/v1/me/gill") return Response.json({ prices: [{ itemId: "trout", price: 10 }] });
        if (url === "/api/v1/me/gill/sales") {
          backpack = [{ itemId: "gold", quantity: 20 }];
          return Response.json({ itemId: "trout", quantity: 1, goldEarned: 10, items: backpack }, { status: 201 });
        }
        throw new Error(`unexpected ${url}`);
      }),
    );
    render(<App />);
    await screen.findByRole("heading", { name: "Todos" });
    await openPlace(/Off the Hook/);
    await userEvent.click(await screen.findByRole("button", { name: "Sell to Gill" }));
    await userEvent.click(await screen.findByRole("button", { name: "Trout, 1, Common" }));
    await userEvent.click(screen.getByRole("button", { name: "Sell 1 for 10 Peachies" }));
    expect(await screen.findByTestId("toast")).toHaveTextContent("+10 Peachies");
    expect(within(screen.getByRole("contentinfo")).getByTestId("hud-gold")).toHaveAccessibleName("20 gold");
    expect(screen.getByTestId("toast")).toHaveTextContent(GILL_NETTER.catchphrase);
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

describe("INV-11, INV-15: categories", () => {
  it("only the ones with something show; they filter; Peachies come first, under All only", async () => {
    shopServer(BAG);
    render(<BagScreen onOffline={() => {}} />);
    const chips = within(await screen.findByRole("group", { name: "Categories" })).getAllByRole("button");
    expect(chips.map((c) => c.textContent)).toEqual(["All", "Sell", "Tools", "Fish", "Crops"]);
    expect(chips[0]).toHaveAttribute("aria-pressed", "true");
    const names = () => within(screen.getByRole("list", { name: "Your items" })).getAllByRole("button").map((b) => b.getAttribute("aria-label"));
    expect(names()).toEqual(["Peachies, 40", "Trusty Fishing pole, 1", "Trout, 2, Common", "Bloom Bass, 1, Rare", "Strawberry, 4"]);
    await userEvent.click(chips[3]!);
    expect(names()).toEqual(["Trout, 2, Common", "Bloom Bass, 1, Rare"]);
    expect(chips[3]).toHaveAttribute("aria-pressed", "true");
  });

  it("a backpack with nothing in it says so", async () => {
    shopServer([]);
    render(<BagScreen onOffline={() => {}} />);
    expect(await screen.findByText("Your backpack is empty.")).toBeInTheDocument();
  });

  it("ITEM-5: every item has a category and a line about where it comes from", () => {
    expect(categoryOf("gold")).toBeNull();
    const lines = Object.fromEntries(ITEMS.filter((i) => i.id !== "gold").map((i) => [i.id, [CATEGORY_NAME[categoryOf(i.id)!], originOf(i.id)]]));
    const made = (kind: string) => Object.fromEntries([...["stone", "copper", "gold", "diamond", "darksteel", "mythreal", "adamantine", "necronium"].map((t) => [`${t}-${kind}`, ["Tools", "Made at your workbench"]])]);
    expect(lines).toEqual({
      ...Object.fromEntries(CLOTHES.map(({ id }) => [id, ["Clothes", `${["plaid-shirt", "overalls", "boots"].includes(id) ? "Every farmer starts with one, and Taylor Hemmings sells more" : id === "jack-o-lantern" ? "Can't be found for now" : "Taylor Hemmings sells it"}. Put it on in Profile, under Wardrobe`]])), // AVATAR-27
      "fishing-pole": ["Tools", "From Gill Netter, free"],
      "iron-fishing-pole": ["Tools", "From Gill Netter, or made at your workbench"],
      ...made("fishing-pole"),
      ...Object.fromEntries(["stone-armor", "copper-armor", "gold-armor", "diamond-armor", "darksteel-armor", "mythreal-armor", "adamantine-armor", "necronium-armor"].map((id) => [id, ["Tools", "Made at your workbench"]])),
      ...Object.fromEntries(["Copper", "Iron", "Gold", "Darksteel", "Mythreal", "Adamantine", "Necronium"].map((m) => [`${m.toLowerCase()}-ingot`, ["Stone and jewels", `Smelted from ${m} Ore. Makes tools at your workbench`]])), // docs/design/smelters.md
      ...Object.fromEntries(FISH_SET_IDS.flatMap((set) => RARITIES.flatMap((r) => FISH_SETS[set][r].map((id) => [id, ["Fish", `${RARITY_NAME[r]}. Caught at Lazy Lure Pond${{ core: "", sprong: " in Spring", soomer: " in Summer", fumble: " in Fall", winturr: " in Winter" }[set]}`]])))), // FISH-9
      "iron-armor": ["Tools", "From Marnie Trinkett, or made at your workbench"], // TOWN-7
      pickaxe: ["Tools", "From Rocky Rhodes, free"],
      "iron-pickaxe": ["Tools", "From Rocky Rhodes, or made at your workbench"],
      ...made("pickaxe"),
      stone: ["Stone and jewels", "Found in Pebblepick Tunnel"],
      coal: ["Stone and jewels", "Found in Pebblepick Tunnel, from stage 05, or smelted from Wood Planks"],
      ...Object.fromEntries([["copper", 11], ["iron", 21], ["gold", 31], ["darksteel", 51], ["mythreal", 61], ["adamantine", 71], ["necronium", 81]].map(([m, from]) => [`${m}-ore`, ["Stone and jewels", `Found in Pebblepick Tunnel, from stage ${from}. Smelt it into an ingot`]])),
      sand: ["Stone and jewels", "Found in Pebblepick Tunnel, from stage 15. Smelt it into Glass"],
      glass: ["Stone and jewels", "Smelted from Sand. For an aquarium, an alchemy stand or a Glass Bottle"], // SMELT-3
      "glass-bottle": ["Magic", "Made from Glass at your workbench. Potions go in it"], // CRAFT-8
      paper: ["Magic", "Made from Wood Planks at your workbench. Spell scrolls are written on it"],
      "health-potion": ["Magic", "Brewed on your alchemy stand"], // ALCH-3
      "firebolt-scroll": ["Magic", "Made at your magic table. Cast it in a battle, with the Item button"], // MAGIC-2
      ...Object.fromEntries(RUNES.map((r) => [r, ["Magic", "Made at your magic table, and goes on a tool there"]])), // MAGIC-6
      "uncut-diamond": ["Stone and jewels", "Found in Pebblepick Tunnel, from stage 41. Cut it at your workbench"],
      diamond: ["Stone and jewels", "Cut from an Uncut Diamond at your workbench. Makes Diamond tools and armor there"], // CRAFT-7
      "uncut-bloomstone": ["Stone and jewels", "Can't be found for now. Rocky Rhodes still buys them"],
      "uncut-sunburst-ruby": ["Stone and jewels", "Can't be found for now. Rocky Rhodes still buys them"],
      "uncut-amberleaf": ["Stone and jewels", "Can't be found for now. Rocky Rhodes still buys them"],
      "uncut-frost-sapphire": ["Stone and jewels", "Can't be found for now. Rocky Rhodes still buys them"],
      ...Object.fromEntries(["bloomstone", "sunburst-ruby", "amberleaf", "frost-sapphire"].map((id) => [id, ["Stone and jewels", "A cut jewel. The mine gives only uncut ones"]])),
      "watering-can": ["Tools", "From Petunia Potts, free"],
      "iron-watering-can": ["Tools", "From Petunia Potts, or made at your workbench"],
      ...made("watering-can"),
      "strawberry-seeds": ["Seeds", "Petunia sells these in Spring"],
      axe: ["Tools", "From Walter Wall, free"],
      "iron-axe": ["Tools", "From Walter Wall, or made at your workbench"],
      ...made("axe"),
      sword: ["Tools", "From Marnie Trinkett, free"], // docs/design/town.md
      "iron-sword": ["Tools", "From Marnie Trinkett, or made at your workbench"],
      ...made("sword"),
      "oak-wood": ["Wood and finds", "Found in Acornwhistle Woods. Saw it into planks at your workbench"],
      "wood-planks": ["Wood and finds", "Sawn from any wood at your workbench. Nearly everything is built from them"], // CRAFT-9
      "maple-wood": ["Wood and finds", "Found foraging, from stage 21. Saw it into planks, or make tier 1 runes at your magic table"],
      "willow-wood": ["Wood and finds", "Found foraging, from stage 41. Saw it into planks, or make tier 2 runes at your magic table"],
      "cherry-wood": ["Wood and finds", "Found foraging, from stage 71. Saw it into planks, or make tier 3 runes at your magic table"],
      "four-leaf-clover": ["Wood and finds", "Found foraging, from stage 31. Makes Luck runes at your magic table"],
      "walnut": ["Wood and finds", "Found foraging, from stage 51. Makes Unbreaking runes at your magic table"],
      "owl-feather": ["Wood and finds", "Found foraging, from stage 61. Makes Wisdom runes at your magic table"],
      "fairy-truffle": ["Wood and finds", "Can't be found for now. Walter Wall still buys them"],
      "golden-honeycomb": ["Wood and finds", "Can't be found for now. Walter Wall still buys them"],
      "royal-acorn": ["Wood and finds", "Can't be found for now. Walter Wall still buys them"],
      "frostcap-mushroom": ["Wood and finds", "Can't be found for now. Walter Wall still buys them"],
      bone: ["Keepsakes", "From Rattlebones, in Mosslantern Depths"],
      "serpent-scale": ["Keepsakes", "From the Pond Serpent, in Mosslantern Depths"],
      "tuft-of-fur": ["Keepsakes", "From Sasquatch, in Mosslantern Depths"],
      "shed-snakeskin": ["Keepsakes", "From Hissy Fitz, on stage 10 of Pebblepick Tunnel"],
      "iron-heart": ["Keepsakes", "From Rusty Hinges, on stage 20 of Pebblepick Tunnel"],
      "ember-scale": ["Keepsakes", "From Scorchibald, on stage 30 of Pebblepick Tunnel"],
      "diamond-monocle": ["Keepsakes", "From Seymour Lots, on stage 40 of Pebblepick Tunnel"],
      "cracked-helm": ["Keepsakes", "From Sir Mortimer Gloom, on stage 50 of Pebblepick Tunnel"],
      "velvet-cape": ["Keepsakes", "From Count Snackula, on stage 60 of Pebblepick Tunnel"],
      "spiked-shell": ["Keepsakes", "From Tara Rasque, on stage 70 of Pebblepick Tunnel"],
      "cursed-crown": ["Keepsakes", "From Lichard, on stage 80 of Pebblepick Tunnel"],
      // docs/design/animals.md.
      "milk-pail": ["Tools", "From Daisy Grazer, free"],
      "iron-milk-pail": ["Tools", "From Daisy Grazer, or made at your workbench"],
      ...made("milk-pail"),
      feed: ["Animals", "Daisy Grazer sells it. 1 fills a trough"],
      milk: ["Animals", "From your cows. Drink it, or use it in your creamery. Daisy Grazer buys it"],
      egg: ["Animals", "From your chickens. Daisy Grazer buys it"], // docs/design/animals.md
      "scrambled-eggs": ["Food", "Cooked in your kitchen"], // docs/design/kitchen.md
      "cooked-fish": ["Food", "Cooked in your kitchen"],
      coffee: ["Food", "Brewed in your kitchen"],
      honey: ["Food", "Found foraging, from stage 11. Makes Yogurt in your creamery, and Efficiency runes at your magic table"], // GATHER-5
      mayonnaise: ["Food", "Made in your creamery. Can't be eaten on its own"],
      cheese: ["Food", "Made in your creamery"],
      yogurt: ["Food", "Made in your creamery"],
      "thistle-seeds": ["Seeds", "Petunia sells these in Spring"],
      thistle: ["Crops", "Plant in Spring"],
      "peach-seeds": ["Seeds", "Petunia sells these in Summer"],
      "pumpkin-seeds": ["Seeds", "Petunia sells these in Fall"],
      "coffee-seeds": ["Seeds", "Petunia sells these in Fall"],
      strawberry: ["Crops", "Plant in Spring"],
      peach: ["Crops", "Plant in Summer"],
      pumpkin: ["Crops", "Plant in Fall"],
      "coffee-beans": ["Crops", "Plant in Fall"],
    });
    expect([buyerOf("trout"), buyerOf("stone"), buyerOf("peach"), buyerOf("pickaxe"), buyerOf("peach-seeds")]).toEqual(["gill", "rocky", "petunia", null, "petunia"]);
    expect([buyerOf("oak-wood"), buyerOf("royal-acorn"), buyerOf("axe")]).toEqual(["walter", "walter", null]);
    expect(["milk", "mayonnaise", "cheese", "yogurt", "honey", "thistle"].map((id) => buyerOf(id as never))).toEqual(["daisy", "daisy", "daisy", "daisy", "walter", "petunia"]);
    expect(buyerOf("bone")).toBe("marnie"); // docs/design/town.md
  });
});

describe("BAG-4, BAG-10: an item's card", () => {
  it("its facts and what the shop pays, with no request of its own; sold right there", async () => {
    const sales = shopServer(BAG);
    const onToast = vi.fn();
    render(<BagScreen onOffline={() => {}} onToast={onToast} />);
    await userEvent.click(await screen.findByRole("button", { name: "Bloom Bass, 1, Rare" }));
    const card = within(screen.getByRole("dialog", { name: "Bloom Bass ×1" }));
    expect(card.getByTestId("item-kind")).toHaveTextContent("Rare");
    expect(card.getByTestId("item-origin")).toHaveTextContent("Caught at Lazy Lure Pond in Spring");
    expect(card.getByTestId("item-price")).toHaveTextContent("Gill pays 80 Peachies each");
    expect(vi.mocked(fetch).mock.calls.map(([u]) => u)).toEqual(["/api/v1/me/inventory"]);
    expect(card.getByRole("button", { name: "Throw away" })).toBeEnabled(); // ITEM-7
    await userEvent.click(card.getByRole("button", { name: "Sell 1 for 80 Peachies" }));
    await waitFor(() => expect(sales).toEqual([{ itemId: "bloom-bass", quantity: 1 }]));
    expect(onToast).toHaveBeenCalledWith(expect.objectContaining({ icon: "/icons/person-gill.png", says: GILL_NETTER.catchphrase }));
  });

  it("a tool has no price; one in use says so", async () => {
    shopServer(BAG);
    render(<BagScreen onOffline={() => {}} />);
    await userEvent.click(await screen.findByRole("button", { name: "Trusty Fishing pole, 1" }));
    const card = within(screen.getByTestId("item-card"));
    expect(card.getByTestId("item-kind")).toHaveTextContent("Tools · Trusty");
    expect(card.queryByTestId("item-price")).not.toBeInTheDocument();
    expect(card.queryByRole("button", { name: /^Sell/ })).not.toBeInTheDocument();
    expect(card.getAllByText("In use").length).toBeGreaterThan(0);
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
    await screen.findByRole("heading", { name: "Todos" });
    await openPlace("Profile");
    const card = screen.getByTestId("character-card");
    expect(card).toHaveTextContent("SunnyPeach42");
    // BAG-6: the farm's name and day count are on the farm page now (FARMUI-1).
    expect(card).not.toHaveTextContent("Bramble Farm");
    expect(within(card).getByTestId("avatar-head")).toBeInTheDocument(); // AVATAR-29
    expect(card).toContainElement(screen.getByRole("button", { name: "Change your name" }));
  });

  it("ACCOUNT-9: Settings: This phone, About, then Account with the delete line", () => {
    render(<SettingsScreen names={{ farmer: "Wren", farm: "farmton" }} onFarmers={() => {}} onDeleted={() => {}} onOffline={() => {}} />);
    expect(screen.getAllByRole("heading").map((h) => h.textContent)).toEqual(["This phone", "About", "Account"]);
    expect(screen.getByRole("button", { name: "Delete this farmer" })).toHaveAccessibleDescription("Erases this farmer, their farm and backpack. Your other farmers stay.");
  });
});

describe("FE-11: tap targets", () => {
  it("every shop and Bag button is at least 44 x 44", async () => {
    shopServer(BAG, { prices: [{ itemId: "trout", price: 10 }], stock: [{ itemId: "strawberry-seeds", price: 10 }] });
    const { unmount } = render(<MerchantScreen merchant={PETUNIA_POTTS} onOffline={() => {}} />);
    await screen.findByRole("list", { name: "For sale" });
    for (const b of [...screen.getAllByRole("button", { hidden: true }), ...screen.getAllByRole("tab")]) {
      expect(b.className).toContain("min-h-11");
      expect(b.className).toContain("min-w-11");
    }
    unmount();
    render(<BagScreen onOffline={() => {}} />);
    await screen.findByRole("list", { name: "Your items" });
    for (const b of screen.getAllByRole("button")) expect(b.className).toContain("min-h-11");
  });
});
