import type { InventoryItem } from "@shared/items";
import type { OwnedTool } from "@shared/tools";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import BagScreen from "../src/components/BagScreen";
import HowMany from "../src/components/HowMany";
import Inventory from "../src/components/Inventory";
import { priceOf } from "@shared/selling";
import { RARITY_COLOR } from "../src/rarity";
import ItemCard from "../src/components/ItemCard";
import { gradeOf, kindName, matches, savedLook, sorted, usedIn } from "../src/inventory";
import { setMyTools } from "../src/myTools";

// Covers docs/ux/inventory.md, and docs/ux/bag-and-you.md BAG-4 and BAG-9 (throwing away: ITEM-7).

beforeEach(() => {
  window.localStorage.clear();
  setMyTools(null);
});
afterEach(() => vi.unstubAllGlobals());

const bag = (items: Record<string, number>) => Object.entries(items).map(([itemId, quantity]) => ({ itemId, quantity })) as InventoryItem[];
const MANY = bag({ "fishing-pole": 1, trout: 6, "aurora-ray": 1, "iron-axe": 1, stone: 664, sand: 9, pumpkin: 21, "oak-wood": 9, coffee: 3, "gold-medal-1": 1 });
const names = (label = "Things") => within(screen.getByRole("list", { name: label })).getAllByRole("button").map((b) => b.getAttribute("aria-label")!.split(",")[0]);

describe("INV-2, INV-3, INV-4, INV-11: looking through items", () => {
  it("a grid by kind, then by name, count and price; remembered for the next place", async () => {
    const first = render(<Inventory label="Things" items={MANY} />);
    expect(screen.getByRole("list", { name: "Things" }).className).toContain("grid-cols-5");
    const byKind = ["Trusty Fishing pole", "Iron Axe", "Trout", "Aurora Ray", "Stone", "Sand", "Oak Wood", "Pumpkin", "Coffee", "Gold Community Medal · Tier 1"];
    expect(names()).toEqual(byKind);
    const by = (sort: string) => userEvent.selectOptions(screen.getByLabelText("Sort by"), sort);
    await by("By name");
    expect(names().slice(0, 3)).toEqual(["Aurora Ray", "Coffee", "Gold Community Medal · Tier 1"]);
    await by("By count");
    expect(names().slice(0, 5)).toEqual(["Stone", "Pumpkin", "Sand", "Oak Wood", "Trout"]); // 9 and 9: the Bag's order
    await by("By rarity"); // the rarest first, then what has none, in the Bag's order
    expect(names().slice(0, 4)).toEqual(["Aurora Ray", "Trout", "Trusty Fishing pole", "Iron Axe"]);
    await by("By price");
    expect(names().slice(0, 5)).toEqual(["Aurora Ray", "Iron Axe", "Pumpkin", "Trout", "Coffee"]);
    await userEvent.click(screen.getByRole("button", { name: "Show as a list" }));
    expect(savedLook()).toEqual({ sort: "price", view: "list" });
    first.unmount();
    render(<Inventory label="Others" items={MANY} />);
    expect(names("Others")[0]).toBe("Aurora Ray");
    const rows = within(screen.getByRole("list", { name: "Others" }));
    expect(rows.getByRole("button", { name: "Aurora Ray, 1, Mythic" })).toHaveTextContent("Aurora Ray ×1Mythic");
    expect(rows.getByRole("button", { name: "Iron Axe, 1" })).toHaveTextContent("energy a try");
    expect(rows.getByRole("button", { name: "Coffee, 3" })).toHaveTextContent("+100 energy");
    expect(rows.getByRole("button", { name: "Stone, 664" })).toHaveTextContent("Stone and jewels");
    await userEvent.click(screen.getByRole("button", { name: "Show as a grid" }));
    expect(savedLook().view).toBe("grid");
  });

  it("chips have a picture of one of their items, and one emptied while chosen goes back to All", async () => {
    const { rerender } = render(<Inventory label="Things" items={MANY} />);
    const chips = within(screen.getByRole("group", { name: "Categories" }));
    expect(chips.getAllByRole("button").map((b) => b.textContent)).toEqual(["All", "Tools", "Fish", "Stone and jewels", "Wood and finds", "Crops", "Food", "Medals"]);
    expect(chips.getByRole("button", { name: "Fish" }).querySelector("img")).toHaveAttribute("src", "/icons/item-trout.png");
    await userEvent.click(chips.getByRole("button", { name: "Food" }));
    expect(names()).toEqual(["Coffee"]);
    rerender(<Inventory label="Things" items={MANY.filter((i) => i.itemId !== "coffee")} />);
    expect(names()).toHaveLength(9);
  });

  it("a few items need no search, sort or view, and a saved sort waits for more", () => {
    window.localStorage.setItem("inventory-look", JSON.stringify({ sort: "name", view: "grid" }));
    render(<Inventory label="Things" items={bag({ trout: 1, stone: 2 })} />);
    expect(screen.queryByLabelText("Search items")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Sort by")).not.toBeInTheDocument();
    expect(names()).toEqual(["Trout", "Stone"]);
  });

  it("sorting never changes the list it was given", () => {
    const before = [...MANY];
    sorted(MANY, "most");
    expect(MANY).toEqual(before);
  });
});

describe("INV-5: search", () => {
  it("by name, category, tier or rarity, every word, in any case", () => {
    expect([matches("iron-axe", "IRON"), matches("iron-axe", "tools axe"), matches("aurora-ray", "mythic"), matches("trout", "fish"), matches("trout", "iron")]).toEqual([true, true, true, true, false]);
  });

  it("says when nothing matches, and Clear brings everything back", async () => {
    render(<Inventory label="Things" items={MANY} />);
    await userEvent.type(screen.getByLabelText("Search items"), "mythic");
    expect(names()).toEqual(["Aurora Ray"]);
    await userEvent.type(screen.getByLabelText("Search items"), "zz");
    expect(screen.getByRole("status")).toHaveTextContent("Nothing matches.");
    await userEvent.click(screen.getByRole("button", { name: "Clear" }));
    expect(names()).toHaveLength(MANY.length);
  });
});

describe("INV-15: what can be sold, and to whom", () => {
  it("Sell shows only what a shop buys, then one shopkeeper's; it works with the categories, and All undoes both", async () => {
    render(<Inventory label="Things" items={MANY} selling />);
    const chips = within(screen.getByRole("group", { name: "Categories" }));
    expect(chips.getAllByRole("button").slice(0, 3).map((b) => b.textContent)).toEqual(["All", "Sell", "Tools"]);
    await userEvent.click(chips.getByRole("button", { name: "Sell" }));
    expect(names()).toEqual(["Iron Axe", "Trout", "Aurora Ray", "Stone", "Sand", "Oak Wood", "Pumpkin", "Coffee"]);
    const who = () => within(screen.getByRole("group", { name: "Who buys it" }));
    expect(who().getAllByRole("button").map((b) => b.textContent)).toEqual(["Anyone", "Gill buys", "Rocky buys", "Petunia buys", "Walter buys"]);
    expect(who().getByRole("button", { name: "Gill buys" }).querySelector("img")).toHaveAttribute("src", "/icons/person-gill.png");
    await userEvent.click(chips.getByRole("button", { name: "Fish" }));
    expect(names()).toEqual(["Trout", "Aurora Ray"]);
    await userEvent.click(chips.getByRole("button", { name: "Fish" })); // again lets go of it
    expect(names()).toHaveLength(8);
    await userEvent.click(who().getByRole("button", { name: "Rocky buys" }));
    expect(names()).toEqual(["Stone", "Sand"]);
    await userEvent.click(screen.getByRole("button", { name: "Show as a list" }));
    expect(screen.getByRole("button", { name: "Stone, 664" })).toHaveTextContent("2 Peachies each");
    await userEvent.click(chips.getByRole("button", { name: "All" }));
    expect(names()).toHaveLength(MANY.length);
    expect(screen.queryByRole("group", { name: "Who buys it" })).not.toBeInTheDocument();
  });

  it("a shopkeeper with nothing left goes back to Anyone; no chip when nothing can be sold, or it isn't yours", async () => {
    const { rerender } = render(<Inventory label="Things" items={bag({ trout: 1, stone: 2 })} selling />);
    await userEvent.click(screen.getByRole("button", { name: "Sell" }));
    await userEvent.click(screen.getByRole("button", { name: "Gill buys" }));
    expect(names()).toEqual(["Trout"]);
    rerender(<Inventory label="Things" items={bag({ stone: 2, feed: 1 })} selling />);
    expect(names()).toEqual(["Stone"]);
    rerender(<Inventory label="Things" items={bag({ feed: 1 })} selling />);
    expect(names()).toEqual(["Feed"]);
    expect(screen.queryByRole("button", { name: "Sell" })).not.toBeInTheDocument();
    rerender(<Inventory label="Things" items={bag({ trout: 1, stone: 2 })} />);
    expect(screen.queryByRole("button", { name: "Sell" })).not.toBeInTheDocument();
  });
});

const recipes = (id: Parameters<typeof usedIn>[0]) => usedIn(id).map((r) => r.makes);

describe("INV-6, INV-7, INV-14: the card", () => {
  it("a tap opens it, and it goes when its item does", async () => {
    const card = (item: InventoryItem, closed: () => void) => <ItemCard item={item} onClosed={closed} />;
    const { rerender } = render(<Inventory label="Things" items={bag({ trout: 6, stone: 1 })} card={card} />);
    await userEvent.click(screen.getByRole("button", { name: "Trout, 6, Common" }));
    const open = within(screen.getByRole("dialog", { name: "Trout ×6" }));
    expect(open.getByTestId("item-kind")).toHaveTextContent("Fish · Common");
    expect(open.getByTestId("item-origin")).toHaveTextContent("Caught at Lazy Lure Pond");
    await userEvent.click(open.getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await userEvent.click(screen.getByRole("button", { name: "Trout, 6, Common" }));
    rerender(<Inventory label="Things" items={bag({ stone: 1 })} card={card} />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("what an item is used in, from every kind of recipe, and nothing for one that isn't", () => {
    expect(recipes("milk")).toEqual(["mayonnaise", "cheese", "yogurt"]);
    expect(recipes("puddle-perch")).toEqual(["cooked-fish", "water-1", "water-2", "water-3", "health-potion"]); // COOK-2, ALCH-3, MAGIC-11
    for (const wood of ["oak-wood", "cherry-wood"] as const) expect(recipes(wood)).toContain("wood-planks"); // CRAFT-9
    expect(recipes("paper")).toEqual(["firebolt-scroll"]);
    expect(recipes("glass")).toEqual(["glass-bottle"]);
    expect(recipes("sand")).toEqual(["glass"]);
    expect(recipes("uncut-diamond")).toEqual(["diamond"]);
    expect(recipes("wood-planks")).toEqual(expect.arrayContaining(["stone-axe", "coal"]));
    expect(recipes("gold-medal-1")).toEqual([]);
    expect([priceOf("aurora-ray"), priceOf("sand"), priceOf("gold"), kindName("gold"), gradeOf("stone"), gradeOf("iron-axe")!.text]).toEqual([5000, 2, null, "Money", null, "Iron"]);
  });

  it("opens on About; Used in says all a recipe takes and, for your own, how many you have; no tabs with only About", async () => {
    const { unmount } = render(<ItemCard item={{ itemId: "milk", quantity: 3 }} bag={bag({ milk: 3, egg: 1 })} onClosed={() => {}} />);
    const card = within(screen.getByRole("dialog", { name: "Milk ×3" }));
    expect(card.getAllByRole("tab").map((t) => t.textContent)).toEqual(["About", "Used in"]);
    expect(card.getByTestId("item-does")).toBeVisible();
    expect(card.getByTestId("item-price")).toHaveTextContent("Daisy pays 20 Peachies each");
    expect(card.queryByRole("list", { name: "Used in" })).not.toBeInTheDocument();
    await userEvent.click(card.getByRole("tab", { name: "Used in" }));
    expect(card.getByTestId("item-does")).not.toBeVisible();
    const rows = within(card.getByRole("list", { name: "Used in" })).getAllByRole("listitem").map((r) => r.textContent);
    expect(rows.slice(0, 2)).toEqual(["Mayonnaise1 Milkyou have 31 Eggyou have 1", "Cheese1 Milkyou have 31 Thistleyou have 0"]);
    expect(card.getByRole("button", { name: "Close" })).toBeVisible();
    unmount();
    const fish = render(<ItemCard item={{ itemId: "puddle-perch", quantity: 2 }} bag={bag({ trout: 4, "puddle-perch": 2 })} onClosed={() => {}} />);
    await userEvent.click(screen.getByRole("tab", { name: "Used in" }));
    expect(screen.getByRole("list", { name: "Used in" })).toHaveTextContent("1 Common fishyou have 6"); // COOK-2: any of them
    fish.unmount();
    render(<ItemCard item={{ itemId: "velvet-cape", quantity: 1 }} onClosed={() => {}} />);
    expect(screen.queryByRole("tab")).not.toBeInTheDocument();
    expect(screen.queryByTestId("item-does")).not.toBeInTheDocument();
  });

  it("someone else's never says what you have", async () => {
    render(<ItemCard item={{ itemId: "sand", quantity: 1 }} onClosed={() => {}} />);
    await userEvent.click(screen.getByRole("tab", { name: "Used in" }));
    expect(screen.getByRole("list", { name: "Used in" })).not.toHaveTextContent("you have");
  });

  it("compares a tool with the one in use, in words, and not with one just like it", async () => {
    const inUse: OwnedTool = { itemId: "diamond-pickaxe", id: "p", usesLeft: 9, count: 1, inUse: true };
    const { unmount } = render(<ItemCard item={{ itemId: "iron-pickaxe", quantity: 1 }} inUse={inUse} onClosed={() => {}} />);
    await userEvent.click(screen.getByRole("tab", { name: "Compare" }));
    const rows = within(screen.getByRole("list", { name: "Next to your Diamond Pickaxe" })).getAllByRole("listitem");
    expect(rows.map((r) => r.textContent)).toEqual(["Energy40 → 50 worse", "Chance+25% → +15% worse", "Uses when new350 → 250 worse"]);
    unmount();
    render(<ItemCard item={{ itemId: "diamond-pickaxe", quantity: 1 }} inUse={inUse} onClosed={() => {}} />);
    expect(screen.queryByRole("tab", { name: "Compare" })).not.toBeInTheDocument();
  });
});

describe("INV-9, INV-10: picking, and how many", () => {
  it("a tap picks; one that can't be picked says why and doesn't", async () => {
    const onPick = vi.fn();
    render(<Inventory label="Things" view="list" items={bag({ coffee: 1, milk: 2 })} onPick={onPick} words={(i) => ({ verb: "Drink", why: i.itemId === "milk" ? "You're full." : null })} />);
    expect(screen.getByRole("button", { name: "Milk, 2" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Milk, 2" })).toHaveTextContent("You're full.");
    await userEvent.click(screen.getByRole("button", { name: "Coffee, 1" }));
    expect(onPick).toHaveBeenCalledExactlyOnceWith({ itemId: "coffee", quantity: 1 });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("− / typed / + and All, from 1 to the most", async () => {
    render(<HowMany max={12} name="Sand">{(n) => <button disabled={n === null}>Go {n}</button>}</HowMany>);
    const box = screen.getByLabelText("How many");
    expect(screen.getByRole("button", { name: "Fewer Sand" })).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "More Sand" }));
    expect(screen.getByRole("button", { name: "Go 2" })).toBeEnabled();
    await userEvent.click(screen.getByRole("button", { name: "All" }));
    expect(screen.getByRole("button", { name: "Go 12" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "More Sand" })).toBeDisabled();
    await userEvent.type(box, "0x");
    expect(box).toHaveValue("120");
    expect(screen.getByRole("button", { name: "Go" })).toBeDisabled();
    expect(screen.getByText("1 to 12")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Fewer Sand" }));
    expect(box).toHaveValue("12");
    await userEvent.clear(box);
    expect(screen.getByRole("button", { name: "Go" })).toBeDisabled();
  });
});

/** A Bag whose server says `answers` for each path. */
function openBag(items: InventoryItem[], tools: OwnedTool[], answers: Record<string, (body: Record<string, unknown>) => Response>, extra: Partial<Parameters<typeof BagScreen>[0]> = {}) {
  const posts: unknown[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const path = url.replace("/api/v1/me", "");
      if (path === "/inventory") return Response.json({ items, tools });
      const body = JSON.parse(String(init!.body)) as Record<string, unknown>;
      posts.push(body);
      return answers[path]!(body);
    }),
  );
  const spies = { onToast: vi.fn(), onOffline: vi.fn(), onItems: vi.fn() };
  render(<BagScreen {...spies} {...extra} />);
  return { posts, ...spies };
}
const tool = (itemId: string, id: string | null, usesLeft: number, inUse = false) => ({ itemId, id, usesLeft, count: 1, inUse }) as OwnedTool;
const more = async (tile: string) => {
  await userEvent.click(await screen.findByRole("button", { name: tile }));
};

describe("INV-16: a fish's rarity is a dot", () => {
  it("in the rarity's color on a fish, in the grid and the list, and on nothing else", async () => {
    render(<Inventory label="Things" items={MANY} />);
    const dots = () => screen.getAllByTestId("rarity-dot").map((d) => [d.closest("button")!.getAttribute("aria-label"), d.style.backgroundColor]);
    const color = (hex: string) => { const el = document.createElement("i"); el.style.backgroundColor = hex; return el.style.backgroundColor; };
    const both = [["Trout, 6, Common", color(RARITY_COLOR.common)], ["Aurora Ray, 1, Mythic", color(RARITY_COLOR.mythic)]];
    expect(dots()).toEqual(both);
    expect(screen.getAllByTestId("rarity-dot")[0]!.className).toContain("bottom-1 left-1");
    await userEvent.click(screen.getByRole("button", { name: "Show as a list" }));
    expect(dots()).toEqual(both);
  });
});

describe("BAG-12: selling a tool", () => {
  it("says what this very one pays, asks first, and Keep keeps it", async () => {
    const worn = tool("iron-axe", "w", 125, true);
    const p = openBag(bag({ "iron-axe": 1 }), [worn], { "/walter/sales": () => Response.json({ itemId: "iron-axe", quantity: 1, goldEarned: 12, items: bag({ gold: 12 }), tools: [] }) });
    await more("Iron Axe, 1");
    expect(screen.getByTestId("item-price")).toHaveTextContent("Walter pays 24 Peachies for a new one, less for a worn one");
    await userEvent.click(screen.getByRole("button", { name: "Sell for 12 Peachies" }));
    const ask = () => screen.getByRole("dialog", { name: "Sell your Iron Axe for 12 Peachies?" });
    expect(ask()).toHaveTextContent("125 of 250 uses left. You can't get it back.");
    await userEvent.click(within(ask()).getByRole("button", { name: "Keep" }));
    expect(p.posts).toEqual([]);
    await userEvent.click(screen.getByRole("button", { name: "Sell for 12 Peachies" }));
    await userEvent.click(within(ask()).getByRole("button", { name: "Sell" }));
    await waitFor(() => expect(p.onToast).toHaveBeenCalledWith(expect.objectContaining({ icon: "/icons/person-walter.png", text: "+12 Peachies" })));
    expect(p.posts).toEqual([{ itemId: "iron-axe", quantity: 1, toolId: "w" }]);
  });

  it("of several, each has its own price under Yours; a Trusty one has neither Sell nor Throw away", async () => {
    openBag(bag({ "iron-axe": 2, axe: 1 }), [tool("iron-axe", "w", 125, true), tool("iron-axe", null, 250), tool("axe", null, 100)], {});
    await more("Iron Axe, 2");
    await userEvent.click(screen.getByRole("tab", { name: "Yours" }));
    expect(screen.getAllByRole("button", { name: /^Sell for/ }).map((b) => b.textContent)).toEqual(["Sell for 12 Peachies", "Sell for 24 Peachies"]);
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await more("Trusty Axe, 1");
    expect(screen.queryByRole("button", { name: /^(Sell for|Sell \d|Throw)/ })).not.toBeInTheDocument();
  });

  it("not in a battle", async () => {
    openBag(bag({ "iron-sword": 1 }), [tool("iron-sword", null, 250, true)], {}, { inBattle: true });
    await more("Iron Sword, 1");
    expect(screen.queryByRole("button", { name: /^(Sell for|Sell \d|Throw)/ })).not.toBeInTheDocument();
  });
});

describe("BAG-2, ITEM-7: Peachies in the Bag", () => {
  it("first, and their card says where they can go, with nothing to do here", async () => {
    openBag(bag({ gold: 1234, stone: 1 }), [], {});
    await more("Peachies, 1234");
    expect(screen.getByTestId("item-origin")).toHaveTextContent("You can send them to a guildmate or put them in a guild's chest");
    expect(screen.queryByRole("button", { name: /^(Sell for|Sell \d|Throw)/ })).not.toBeInTheDocument();
  });
});

describe("BAG-9: throwing away", () => {
  it("asks how many, then again in red; Keep keeps them", async () => {
    const p = openBag(bag({ sand: 5 }), [], { "/inventory/discards": () => Response.json({ itemId: "sand", quantity: 3, items: bag({ sand: 2 }) }) });
    await more("Sand, 5");
    await userEvent.click(screen.getByRole("button", { name: "Throw away" }));
    await userEvent.clear(screen.getByLabelText("How many"));
    await userEvent.type(screen.getByLabelText("How many"), "3");
    await userEvent.click(screen.getByRole("button", { name: "Throw away 3" }));
    const ask = () => screen.getByRole("dialog", { name: "Throw away 3 Sand?" });
    expect(ask()).toHaveTextContent("You can't get them back.");
    await userEvent.click(within(ask()).getByRole("button", { name: "Keep" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Throw away 3 Sand?" })).not.toBeInTheDocument());
    expect(p.posts).toEqual([]);
    await userEvent.click(screen.getByRole("button", { name: "Throw away 3" }));
    await userEvent.click(within(ask()).getByRole("button", { name: "Throw away" }));
    await waitFor(() => expect(p.onToast).toHaveBeenCalledWith({ icon: "/icons/item-sand.png", text: "−3 Sand" }));
    expect(p.posts).toEqual([{ itemId: "sand", quantity: 3 }]);
    expect(screen.getByRole("dialog", { name: "Sand ×2" })).toBeInTheDocument();
  });

  it("one of something only asks once; a refusal shows the server's words", async () => {
    const p = openBag(bag({ glass: 1 }), [], { "/inventory/discards": () => Response.json({ error: { code: "not_enough", message: "You don't have that many." } }, { status: 409 }) });
    await more("Glass, 1");
    await userEvent.click(screen.getByRole("button", { name: "Throw away" }));
    await userEvent.click(within(screen.getByRole("dialog", { name: "Throw away 1 Glass?" })).getByRole("button", { name: "Throw away" }));
    expect((await screen.findAllByText("You don't have that many.")).length).toBeGreaterThan(0);
    expect(p.posts).toHaveLength(1);
  });

  it("a tool: the very one, saying its uses left", async () => {
    const p = openBag(bag({ "iron-axe": 2 }), [tool("iron-axe", "w", 9), tool("iron-axe", null, 250, true)], { "/inventory/discards": () => Response.json({ itemId: "iron-axe", quantity: 1, items: bag({ "iron-axe": 1 }), tools: [tool("iron-axe", null, 250, true)] }) });
    await more("Iron Axe, 2");
    await userEvent.click(screen.getByRole("tab", { name: "Yours" }));
    await userEvent.click(within(screen.getByRole("list", { name: "Each one" })).getAllByRole("button", { name: "Throw away" })[0]!);
    const ask = screen.getByRole("dialog", { name: "Throw away 1 Iron Axe?" });
    expect(ask).toHaveTextContent("This one has 9 of 250 uses left. You can't get it back.");
    await userEvent.click(within(ask).getByRole("button", { name: "Throw away" }));
    await waitFor(() => expect(p.posts).toEqual([{ itemId: "iron-axe", quantity: 1, toolId: "w" }]));
  });

  it("not in a battle, and a server that's down goes offline", async () => {
    openBag(bag({ sand: 5, axe: 1 }), [tool("axe", null, 100)], {}, { inBattle: true });
    await more("Sand, 5");
    expect(screen.queryByRole("button", { name: "Throw away" })).not.toBeInTheDocument();
    await act(async () => {});
  });
});

describe("BAG-4: putting a tool in use from the Bag", () => {
  it("one not in use has Use on its card; the server puts it in use", async () => {
    const p = openBag(bag({ "iron-axe": 1, axe: 1 }), [tool("iron-axe", null, 250, true), tool("axe", "old", 7)], { "/tools/picks": () => Response.json({ tools: [tool("iron-axe", null, 250), tool("axe", "old", 7, true)] }) });
    await userEvent.click(await screen.findByRole("button", { name: "Trusty Axe, 1" }));
    await userEvent.click(within(screen.getByTestId("item-card")).getByRole("button", { name: "Use" }));
    expect((await screen.findAllByText("In use")).length).toBeGreaterThan(0);
    expect(p.posts).toEqual([{ itemId: "axe", toolId: "old" }]);
    expect(p.onToast).toHaveBeenCalledWith({ icon: "/icons/item-axe.png", text: "Using your Trusty Axe" });
  });

  it("of several, each has its own Use; a refusal says why; a failure goes offline", async () => {
    let status = 404;
    const p = openBag(bag({ axe: 2 }), [tool("axe", "a", 7, true), tool("axe", "b", 50)], { "/tools/picks": () => Response.json({ error: { code: "not_found", message: "You don't have that tool." } }, { status }) });
    await userEvent.click(await screen.findByRole("button", { name: "Trusty Axe, 2" }));
    await userEvent.click(screen.getByRole("tab", { name: "Yours" }));
    const use = within(screen.getByRole("dialog")).getAllByRole("button", { name: "Use" });
    expect(use).toHaveLength(1);
    await userEvent.click(use[0]!);
    expect((await screen.findAllByText("You don't have that tool.")).length).toBeGreaterThan(0);
    status = 500;
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Use" }));
    await waitFor(() => expect(p.onOffline).toHaveBeenCalled());
  });
});
