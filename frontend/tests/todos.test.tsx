import type { InventoryItem } from "@shared/items";
import type { OwnedTool } from "@shared/tools";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import TodosScreen from "../src/components/TodosScreen";
import { forgetKnown, known, remember } from "../src/known";
import { setMyTools } from "../src/myTools";
import { type Farm, todosFor } from "../src/todos";
import { fakeKennels } from "./helpers/fakeKennels";

// Covers docs/ux/todos.md (TODO).

const tool = (itemId: string, usesLeft = 90, inUse = true) => ({ id: itemId, itemId, usesLeft, inUse }) as unknown as OwnedTool;
const TOOLS = ["fishing-pole", "pickaxe", "axe", "watering-can", "milk-pail"].map((t) => tool(t));
const bag = (items: Record<string, number>) => Object.entries(items).map(([itemId, quantity]) => ({ itemId, quantity })) as InventoryItem[];
const animal = (id: string, over = {}) => ({ id, name: id, fed: true, done: false, ...over });
const building = (n: number, trough: number, ...slots: ReturnType<typeof animal>[]) => ({ n, trough, slots });
const dog = (id: string, over = {}) => ({ id, name: id, coat: "blenheim" as const, wentToday: false, fed: true, trough: 1 as 0 | 1, ...over });
const plots = (over = {}) => ({ plots: [{ plot: 1, ripe: 0, thirsty: 0, growing: 0, empty: 0, ...over }], nextPrice: 250 });
const PLACES: Farm["places"] = [
  { page: "pond", id: "puddlewick-pond", name: "Puddlewick Pond" },
  { page: "tunnel", id: "sproutstone-tunnel", name: "Sproutstone Tunnel" },
  { page: "woodland", id: "blossomwood-grove", name: "Blossomwood Grove" },
];
const QUIET: Farm = {
  energy: 100, month: "sprong", items: [], tools: TOOLS, plots: plots(), barns: [], coops: [], dogs: fakeKennels([]),
  smelters: { smelters: [], nextCost: {} as never }, creameries: { creameries: [], nextCost: {} as never }, jobs: { jobs: [], hearts: [] }, places: PLACES,
};
const BUSY: Farm = {
  ...QUIET,
  items: bag({ feed: 10, "strawberry-seeds": 3, coal: 2, "iron-ore": 2, milk: 1, egg: 1, stone: 10 }),
  plots: plots({ ripe: 2, thirsty: 3, empty: 5 }),
  barns: [building(1, 0, animal("a"), animal("b", { fed: false }))],
  coops: [building(1, 0, animal("c"))],
  dogs: fakeKennels([dog("d", { trough: 0 })]),
  smelters: { smelters: [{ smelter: 1, ore: "iron-ore", ready: true }, { smelter: 2, ore: null, ready: false }], nextCost: {} as never },
  creameries: { creameries: [{ creamery: 1, making: "cheese", ready: true }, { creamery: 2, making: null, ready: false }], nextCost: {} as never },
  jobs: { jobs: [{ id: "j", person: "rocky", itemId: "stone", quantity: 10, pay: 40, daysLeft: 3 }, { id: "k", person: "gill", itemId: "trout", quantity: 10, pay: 100, daysLeft: 3 }], hearts: [] },
};
const ids = (over: Partial<Farm>, from = QUIET) => todosFor({ ...from, ...over }).map((t) => t.id);
const row = (id: string, over: Partial<Farm>, from = QUIET) => todosFor({ ...from, ...over }).find((t) => t.id === id);
const GATHERS = ["pond", "tunnel", "woodland"];

describe("TODO-2: low energy", () => {
  it("below 10 the only row is Sleep, whatever else there is; at 10 the list is back", () => {
    expect(todosFor({ ...BUSY, energy: 9 })).toEqual([expect.objectContaining({ id: "sleep", go: "sleep" })]);
    expect(ids({ energy: 0 }, BUSY)).toEqual(["sleep"]);
    expect(ids({ energy: 10 }, BUSY).length).toBeGreaterThan(10);
  });
});

describe("TODO-3, TODO-7: the rows and their order", () => {
  it("everything at once, troughs first, gathering last", () => {
    expect(ids({}, BUSY)).toEqual([
      "fill-barns", "fill-coops", "fill-dogs", "collect-barns", "collect-coops", "harvest", "take-smelters", "take-creameries",
      "send", "water", "plant", "load-smelters", "load-creameries", "jobs", ...GATHERS,
    ]);
  });

  it("nothing to do leaves fishing, mining and foraging", () => {
    expect(ids({})).toEqual(GATHERS);
    expect(row("pond", {})).toMatchObject({ title: "Fish at Puddlewick Pond", detail: "10 energy a go", go: "pond" });
  });

  it("nothing known yet makes nothing up", () => {
    expect(ids({ items: null, tools: null, plots: null, barns: null, coops: null, dogs: null, smelters: null, creameries: null, jobs: null })).toEqual(GATHERS);
  });

  it("no Load without enough for a recipe, no Plant without seeds that grow now, no job without all its items", () => {
    expect(ids({ items: bag({ coal: 2, "peach-seeds": 4, stone: 9 }) }, BUSY)).not.toEqual(expect.arrayContaining(["load-smelters"]));
    const some = ids({ items: bag({ coal: 2, "peach-seeds": 4, stone: 9 }) }, BUSY);
    for (const id of ["load-smelters", "load-creameries", "plant", "jobs"]) expect(some).not.toContain(id);
    expect(ids({ month: "winturr" }, BUSY)).not.toContain("plant");
  });

  it("DOG-9: a kennel with no dogs isn't filled", () => {
    expect(ids({ items: bag({ feed: 5 }), dogs: fakeKennels([null]) })).toEqual(GATHERS);
  });
});

describe("TODO-4: counts and costs in the row", () => {
  it("as many as energy, Feed and the tool cover, and who wasn't fed", () => {
    expect(row("collect-barns", {}, BUSY)).toMatchObject({ detail: "2 cows · 2 energy · 1 not fed", button: "Milk all", job: { kind: "collect", where: "barns", count: 2 } });
    expect(row("collect-barns", { tools: [...TOOLS.slice(0, 4), tool("milk-pail", 1)] }, BUSY)!.detail).toBe("1 of 2 cows · 1 energy · 1 not fed");
    expect(row("water", { energy: 10 }, BUSY)!.detail).toBe("2 of 3 crops · 10 energy");
    expect(row("fill-barns", { items: bag({ feed: 1 }), barns: [building(1, 0), building(2, 0)] })!.detail).toBe("1 of 2 troughs · 1 Feed · 1 energy");
    expect(row("send", {}, BUSY)).toMatchObject({ detail: "1 dog · 5 energy", button: "Send all" });
    expect(row("take-smelters", {}, BUSY)).toMatchObject({ detail: "1 ready · 1 energy", button: "Take all" });
  });
});

describe("TODO-5: something's missing", () => {
  it("no Feed or no Milk pail leads to Daisy", () => {
    expect(row("fill-barns", { items: bag({}) }, BUSY)).toMatchObject({ detail: "You need Feed", button: "Visit Daisy", go: "daisy" });
    for (const id of ["collect-barns", "collect-coops", "send"]) expect(row(id, { tools: TOOLS.slice(0, 4) }, BUSY)).toMatchObject({ detail: "You need a Milk pail", go: "daisy" });
  });

  it("one owned but none in use leads to where it's picked", () => {
    const tools = TOOLS.map((t) => ({ ...t, inUse: false }));
    expect(["collect-barns", "collect-coops", "send", "harvest", "water"].map((id) => row(id, { tools }, BUSY)!.go)).toEqual(["barns", "coops", "dogs", "plots", "plots"]);
  });
});

describe("TODO-6: a new farmer", () => {
  it("sees each free tool first; each goes once they have it", () => {
    expect(ids({ tools: [] })).toEqual(["get-fishing-pole", "get-pickaxe", "get-axe", "get-watering-can", ...GATHERS]);
    expect(todosFor({ ...QUIET, tools: [] }).slice(0, 4).map((t) => t.go)).toEqual(["gill", "rocky", "walter", "petunia"]);
    expect(ids({ tools: [tool("stone-pickaxe"), tool("axe")] })).toEqual(["get-fishing-pole", "get-watering-can", ...GATHERS]);
  });

  it("with no Watering can its row stands in for Harvest and Water", () => {
    const some = ids({ tools: TOOLS.filter((t) => t.itemId !== "watering-can") }, BUSY);
    expect(some[0]).toBe("get-watering-can");
    expect(some).not.toContain("harvest");
    expect(some).not.toContain("water");
  });
});

describe("TODO-1, TODO-4: the page", () => {
  const STATS = { energy: { current: 100, max: 100 }, health: { current: 10, max: 10 } };
  const AFTER = { energy: { current: 90, max: 100 }, health: { current: 10, max: 10 } };
  beforeEach(() => forgetKnown());
  afterEach(() => { vi.unstubAllGlobals(); setMyTools(null); });

  function page(farm: Farm, answers: Record<string, (body: Record<string, unknown>) => unknown>, { fresh = true } = {}) {
    const posts: { url: string; body: Record<string, unknown> }[] = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
      const path = url.replace("/api/v1/me", "");
      const body = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : {};
      const post = init?.method === "POST";
      if (post) posts.push({ url: path, body });
      const answer = answers[`${post ? "POST " : ""}${path}`];
      if (!answer) throw new Error(`unexpected ${path}`);
      const said = answer(body);
      return said instanceof Response ? said : Response.json(said);
    }));
    for (const key of ["plots", "barns", "coops", "dogs", "smelters", "creameries", "jobs"] as const) if (farm[key]) remember(key, farm[key]);
    act(() => setMyTools([...TOOLS]));
    const spies = { onStats: vi.fn(), onItems: vi.fn(), onGo: vi.fn(), onToast: vi.fn(), onOffline: vi.fn() };
    render(<TodosScreen stats={STATS} month="sprong" items={farm.items as InventoryItem[]} places={PLACES} fresh={fresh} {...spies} />);
    return { posts, ...spies };
  }
  const press = (name: string) => userEvent.click(screen.getByRole("button", { name }));
  const gone = (name: string) => waitFor(() => expect(screen.queryByRole("button", { name })).not.toBeInTheDocument());
  const refused = () => Response.json({ error: { code: "too_tired", message: "The server's words." } }, { status: 409 });
  const barnsAnswer = (trough: number, milkedToday: boolean) => ({ barns: [{ barn: 1, trough, stalls: [{ id: "a", name: "a", fed: true, milkedToday }, null, null, null] }], nextCost: {} });

  it("a row is a picture, words and one button; Go opens its page", async () => {
    const p = page(QUIET, {});
    const rows = within(screen.getByRole("list", { name: "Todos" })).getAllByRole("listitem");
    expect(rows).toHaveLength(3);
    expect(rows[1]!.querySelector("img")).toHaveAttribute("src", "/icons/menu-sproutstone-tunnel.png");
    expect(within(rows[1]!).getAllByRole("button")).toHaveLength(1);
    await press("Go: Mine in Sproutstone Tunnel");
    expect(p.onGo).toHaveBeenCalledWith("tunnel");
  });

  it("FARMUI-20: buttons that do something wait for a fresh farm; Go doesn't", () => {
    page(BUSY, {}, { fresh: false });
    expect(screen.getByRole("button", { name: "Harvest all: Harvest your crops" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Go: Plant some seeds" })).toBeEnabled();
  });

  it("Milk all milks here, on one tap, and the row goes", async () => {
    const p = page({ ...QUIET, barns: [building(1, 1, animal("a"))] }, {
      "POST /cows/milkings": () => ({ ...barnsAnswer(1, true), stats: AFTER, items: bag({ milk: 1 }), milked: [{ cowId: "a", milk: true }] }),
      "/barns": () => barnsAnswer(1, true),
    });
    await press("Milk all: Milk the cows");
    await gone("Milk all: Milk the cows");
    expect(p.posts).toEqual([{ url: "/cows/milkings", body: { barn: 1 } }]);
    expect(p.onStats).toHaveBeenCalledWith(AFTER);
    expect(p.onItems).toHaveBeenCalledWith(bag({ milk: 1 }));
    expect(p.onToast).toHaveBeenCalledWith({ icon: "/icons/item-milk.png", text: "+1 Milk" });
  });

  it("Fill all fills a barn's trough, and a kennel's", async () => {
    const p = page({ ...QUIET, items: bag({ feed: 5 }), barns: [building(1, 0, animal("a", { done: true }))], dogs: fakeKennels([dog("d", { trough: 0, wentToday: true })]) }, {
      "POST /barns/troughs": () => ({ ...barnsAnswer(1, true), stats: AFTER, items: [] }),
      "/barns": () => barnsAnswer(1, true),
      "POST /dogs/troughs": () => ({ ...fakeKennels([dog("d", { trough: 1, wentToday: true })]), stats: AFTER, items: [] }),
    });
    await press("Fill all: Fill the barn troughs");
    await gone("Fill all: Fill the barn troughs");
    await press("Fill all: Fill the kennel troughs");
    await gone("Fill all: Fill the kennel troughs");
    expect(p.posts).toEqual([{ url: "/barns/troughs", body: { barn: 1 } }, { url: "/dogs/troughs", body: { kennel: 1 } }]);
    expect(p.onToast.mock.calls).toEqual([[{ text: "Filled 1 trough" }], [{ text: "Filled 1 trough" }]]);
  });

  it("Harvest all and Water all are one request each", async () => {
    let left = { ripe: 2, thirsty: 3 };
    const p = page({ ...QUIET, plots: plots(left) }, {
      "POST /field/all": ({ action }) => {
        left = action === "harvest" ? { ...left, ripe: 0 } : { ...left, thirsty: 0 };
        return { plots: [{ ...plots(left).plots[0], slots: [] }], items: [], stats: AFTER, slots: 3, crops: 2 };
      },
    });
    await press("Harvest all: Harvest your crops");
    await gone("Harvest all: Harvest your crops");
    await press("Water all: Water your crops");
    await gone("Water all: Water your crops");
    expect(p.posts.map((x) => x.body)).toEqual([{ action: "harvest" }, { action: "water" }]);
    expect(p.onToast.mock.calls).toEqual([[{ text: "Harvested 2 crops" }], [{ text: "Watered 3 plants" }]]);
    expect(known<Farm["plots"]>("plots")!.nextPrice).toBe(250);
  });

  it("Take all empties the smelters and the creameries", async () => {
    const p = page({ ...QUIET, smelters: { ...BUSY.smelters!, smelters: [BUSY.smelters!.smelters[0]!] }, creameries: { ...BUSY.creameries!, creameries: [BUSY.creameries!.creameries[0]!] } }, {
      "POST /smelters/ingots": () => ({ smelters: [{ smelter: 1, ore: null, ready: false }], nextCost: {}, count: 1, got: bag({ "iron-ingot": 1 }), stats: AFTER, items: [] }),
      "POST /creameries/products": () => ({ creameries: [{ creamery: 1, making: null, ready: false }], nextCost: {}, count: 1, got: bag({ cheese: 1 }), stats: AFTER, items: [] }),
    });
    await press("Take all: Empty the smelters");
    await gone("Take all: Empty the smelters");
    await press("Take all: Empty the creameries");
    await gone("Take all: Empty the creameries");
    expect(p.onToast.mock.calls.map(([t]) => t.text)).toEqual(["+1 Iron Ingot", "+1 Cheese"]);
  });

  it.each([[{ itemId: "trout", quantity: 1 }, "+1 Trout"], [null, "The dogs are back. No finds this time."]])("Send all sends the dogs: %j", async (found, says) => {
    const p = page({ ...QUIET, dogs: fakeKennels([dog("d")]) }, {
      "POST /dogs/adventures": () => ({ ...fakeKennels([dog("d", { wentToday: true })]), stats: AFTER, items: [], adventures: [{ dogId: "d", found }] }),
    });
    await press("Send all: Send the dogs on adventures");
    await gone("Send all: Send the dogs on adventures");
    expect(p.onToast).toHaveBeenCalledWith(expect.objectContaining({ text: says }));
  });

  it("a refusal says the server's words and reads the truth again", async () => {
    const farm = { ...QUIET, items: bag({ feed: 5 }), plots: plots({ ripe: 1 }), barns: [building(1, 1, animal("a"))], dogs: fakeKennels([dog("d", { trough: 0 })]), smelters: { ...BUSY.smelters!, smelters: [BUSY.smelters!.smelters[0]!] } };
    const p = page(farm, {
      "POST /field/all": refused, "/plots": () => plots(),
      "POST /cows/milkings": refused, "/barns": () => barnsAnswer(1, true),
      "POST /dogs/troughs": refused, "POST /dogs/adventures": refused, "/dogs": () => fakeKennels([dog("d", { trough: p.posts.length > 3 ? 1 : 0, wentToday: p.posts.length > 4 })]),
      "POST /smelters/ingots": refused, "/smelters": () => ({ smelters: [], nextCost: {} }),
    });
    for (const name of ["Harvest all: Harvest your crops", "Milk all: Milk the cows", "Take all: Empty the smelters", "Fill all: Fill the kennel troughs", "Send all: Send the dogs on adventures"]) {
      await press(name);
      await gone(name);
    }
    expect(p.onToast.mock.calls.map(([t]) => t.text)).toEqual(Array(5).fill("The server's words."));
    expect(p.onOffline).not.toHaveBeenCalled();
  });

  it("a lost connection goes offline", async () => {
    const p = page({ ...QUIET, plots: plots({ ripe: 1 }) }, {});
    await press("Harvest all: Harvest your crops");
    await waitFor(() => expect(p.onOffline).toHaveBeenCalled());
  });
});
