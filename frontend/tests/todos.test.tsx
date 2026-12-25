import type { InventoryItem } from "@shared/items";
import type { OwnedTool } from "@shared/tools";
import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import TodosScreen, { toastsOfAll } from "../src/components/TodosScreen";
import { forgetKnown, known, remember } from "../src/known";
import { setMyTools } from "../src/myTools";
import { type Farm, jobsFor, todosFor } from "../src/todos";
import { fakeKennels } from "./helpers/fakeKennels";

// Covers docs/ux/todos.md (TODO).

const tool = (itemId: string, usesLeft = 90, inUse = true) => ({ id: itemId, itemId, usesLeft, inUse }) as unknown as OwnedTool;
const TOOLS = ["fishing-pole", "pickaxe", "axe", "watering-can", "milk-pail", "sword"].map((t) => tool(t));
const bag = (items: Record<string, number>) => Object.entries(items).map(([itemId, quantity]) => ({ itemId, quantity })) as InventoryItem[];
const animal = (id: string, over = {}) => ({ id, name: id, fed: true, done: false, ...over });
const building = (n: number, trough: number, ...slots: ReturnType<typeof animal>[]) => ({ n, trough, slots });
const dog = (id: string, over = {}) => ({ id, name: id, coat: "blenheim" as const, wentToday: false, fed: true, trough: 1 as 0 | 1, ...over });
const plots = (over = {}) => ({ plots: [{ plot: 1, ripe: 0, thirsty: 0, growing: 0, empty: 0, ...over }], nextPrice: 250 });
const PLACES: Farm["places"] = [
  { page: "pond", id: "fishing", name: "Lazy Lure Pond" },
  { page: "tunnel", id: "mining", name: "Pebblepick Tunnel" },
  { page: "woodland", id: "foraging", name: "Acornwhistle Woods" },
  { page: "delving", id: "delving", name: "Mosslantern Depths" },
];
const QUIET: Farm = {
  energy: 1000, month: "sprong", items: [], tools: TOOLS, plots: plots(), barns: [], coops: [], dogs: fakeKennels([]),
  smelters: { smelters: [], nextCost: {} as never }, creameries: { creameries: [], nextCost: {} as never }, alchemy: { stands: [], nextCost: {} as never }, jobs: { jobs: [], hearts: [] }, places: PLACES,
};
const BUSY: Farm = {
  ...QUIET,
  items: bag({ feed: 10, "strawberry-seeds": 3, coal: 2, "iron-ore": 2, milk: 1, egg: 1, stone: 10 }),
  plots: plots({ thirsty: 3, empty: 5 }),
  barns: [building(1, 0, animal("a"), animal("b", { fed: false }))],
  coops: [building(1, 0, animal("c"))],
  dogs: fakeKennels([dog("d", { trough: 0 })]),
  smelters: { smelters: [{ smelter: 1, ore: "iron-ore", ready: true }, { smelter: 2, ore: null, ready: false }], nextCost: {} as never },
  creameries: { creameries: [{ creamery: 1, making: "cheese", ready: true }, { creamery: 2, making: null, ready: false }], nextCost: {} as never },
  jobs: { jobs: [{ id: "j", person: "rocky", itemId: "stone", quantity: 10, pay: 40, daysLeft: 3 }, { id: "k", person: "gill", itemId: "trout", quantity: 10, pay: 100, daysLeft: 3 }], hearts: [] },
};
const ids = (over: Partial<Farm>, from = QUIET) => todosFor({ ...from, ...over }).map((t) => t.id);
const row = (id: string, over: Partial<Farm>, from = QUIET) => todosFor({ ...from, ...over }).find((t) => t.id === id);
const GATHERS = ["pond", "tunnel", "woodland", "delving"];

describe("ALCHUI-3: alchemy stands on Todos", () => {
  const stands = (...states: ("empty" | "working" | "ready")[]) => ({ stands: states.map((m, i) => ({ stand: i + 1, making: m === "empty" ? null : ("health-potion" as const), ready: m === "ready" })), nextCost: {} as never });
  it("take what's ready, and brew when a Coal, a Glass Bottle and any Common fish are there", () => {
    expect(row("take-alchemy", { alchemy: stands("ready", "ready", "working") })).toMatchObject({ title: "Take your potions", covers: 2, job: { kind: "take", from: "alchemy" } });
    const some = { alchemy: stands("empty") };
    expect(row("load-alchemy", { ...some, items: bag({ coal: 1, "glass-bottle": 1, "mudpie-minnow": 1 }) })).toMatchObject({ title: "Brew some potions", go: "alchemy" });
    expect(row("load-alchemy", { ...some, items: bag({ coal: 1, "glass-bottle": 1, "clover-carp": 1 }) })).toBeUndefined();
  });
});

describe("TODO-2: low energy", () => {
  it("below 60 the only row is Sleep, whatever else there is; at 60 the list is back", () => {
    expect(todosFor({ ...BUSY, energy: 50 })).toEqual([expect.objectContaining({ id: "sleep", go: "sleep" })]);
    expect(ids({ energy: 0 }, BUSY)).toEqual(["sleep"]);
    expect(ids({ energy: 60 }, BUSY).length).toBeGreaterThan(10);
  });
});

describe("TODO-3, TODO-7: the rows and their order", () => {
  it("everything at once, troughs first, gathering last", () => {
    expect(ids({}, BUSY)).toEqual([
      "fill-barns", "fill-coops", "fill-dogs", "collect-barns", "collect-coops", "take-smelters", "take-creameries",
      "send", "water", "plant", "load-smelters", "load-creameries", "jobs", ...GATHERS,
    ]);
  });

  it("nothing to do leaves fishing, mining, foraging and delving", () => {
    expect(ids({})).toEqual(GATHERS);
    expect(row("delving", {})).toMatchObject({ title: "Delve in Mosslantern Depths", detail: "60 energy an attack", go: "delving" });
    expect(row("pond", {})).toMatchObject({ title: "Fish at Lazy Lure Pond", detail: "60 energy a go", go: "pond" });
  });

  it("nothing known yet makes nothing up", () => {
    expect(ids({ items: null, tools: null, plots: null, barns: null, coops: null, dogs: null, smelters: null, creameries: null, alchemy: null, jobs: null })).toEqual(GATHERS);
  });

  it("no Load without enough for a recipe, no Plant without seeds that grow now, no job without all its items", () => {
    expect(ids({ items: bag({ coal: 2, "peach-seeds": 4, stone: 9 }) }, BUSY)).not.toEqual(expect.arrayContaining(["load-smelters"]));
    const some = ids({ items: bag({ coal: 2, "peach-seeds": 4, stone: 9 }) }, BUSY);
    for (const id of ["load-smelters", "load-creameries", "plant", "jobs"]) expect(some).not.toContain(id);
    expect(ids({ month: "winturr" }, BUSY)).not.toContain("plant");
    expect([26, 27].map((day) => ids({ day }, BUSY).includes("plant"))).toEqual([true, false]); // FARM-12
  });

  it("DOG-9: a kennel with no dogs isn't filled", () => {
    expect(ids({ items: bag({ feed: 5 }), dogs: fakeKennels([null]) })).toEqual(GATHERS);
  });
});

describe("TODO-4: counts and costs in the row", () => {
  it("as many as energy, Feed and the tool cover, and who wasn't fed", () => {
    expect(row("collect-barns", {}, BUSY)).toMatchObject({ detail: "2 cows · 120 energy · 1 not fed", button: "Milk all", job: { kind: "collect", where: "barns", count: 2 } });
    expect(row("collect-barns", { tools: [...TOOLS.slice(0, 4), tool("milk-pail", 1)] }, BUSY)!.detail).toBe("1 of 2 cows · 60 energy · 1 not fed");
    expect(row("water", { tools: TOOLS.map((x) => (x.itemId === "watering-can" ? { ...x, usesLeft: 2 } : x)) }, BUSY)!.detail).toBe("2 of 3 crops · 12 energy");
    expect(row("fill-barns", { items: bag({ feed: 1 }), barns: [building(1, 0), building(2, 0)] })!.detail).toBe("1 of 2 troughs · 1 Feed · 10 energy");
    expect(row("send", {}, BUSY)).toMatchObject({ detail: "1 dog · 60 energy", button: "Send all" });
    expect(row("take-smelters", {}, BUSY)).toMatchObject({ detail: "1 ready · 10 energy", button: "Take all" });
  });
});

describe("TODO-5: something's missing", () => {
  it("no Feed or no Milk pail leads to Daisy", () => {
    expect(row("fill-barns", { items: bag({}) }, BUSY)).toMatchObject({ detail: "You need Feed", button: "Visit Daisy", go: "daisy" });
    for (const id of ["collect-barns", "collect-coops", "send"]) expect(row(id, { tools: TOOLS.slice(0, 4) }, BUSY)).toMatchObject({ detail: "You need a Milk pail", go: "daisy" });
  });

  it("one owned but none in use leads to where it's picked", () => {
    const tools = TOOLS.map((t) => ({ ...t, inUse: false }));
    expect(["collect-barns", "collect-coops", "send", "water"].map((id) => row(id, { tools }, BUSY)!.go)).toEqual(["barns", "coops", "dogs", "plots"]);
  });
});

describe("TODO-6: a new farmer", () => {
  it("sees each free tool first; each goes once they have it", () => {
    expect(ids({ tools: [] })).toEqual(["get-fishing-pole", "get-pickaxe", "get-axe", "get-watering-can", "get-sword", ...GATHERS]);
    expect(todosFor({ ...QUIET, tools: [] }).slice(0, 5).map((t) => t.go)).toEqual(["gill", "rocky", "walter", "petunia", "marnie"]);
    expect(ids({ tools: [tool("stone-pickaxe"), tool("axe")] })).toEqual(["get-fishing-pole", "get-watering-can", "get-sword", ...GATHERS]);
  });

  it("with no Watering can its row stands in for Water", () => {
    const some = ids({ tools: TOOLS.filter((t) => t.itemId !== "watering-can") }, BUSY);
    expect(some[0]).toBe("get-watering-can");
    expect(some).not.toContain("water");
  });
});

describe("TODO-8: what Handle all does", () => {
  it("every one-tap row in the rows' order, and nothing that opens a page", () => {
    expect(jobsFor(BUSY).map((t) => t.id)).toEqual(["fill-barns", "fill-coops", "fill-dogs", "collect-barns", "collect-coops", "take-smelters", "take-creameries", "send", "water"]);
    expect(jobsFor(QUIET)).toEqual([]);
  });

  it("skips what can't be paid for or has no tool; under way, it goes on below 60 energy", () => {
    expect(jobsFor({ ...BUSY, items: bag({}) }).map((t) => t.id)).not.toContain("fill-barns");
    expect(jobsFor({ ...BUSY, tools: TOOLS.slice(0, 4) }).map((t) => t.id)).toEqual(["fill-barns", "fill-coops", "fill-dogs", "take-smelters", "take-creameries", "water"]);
    expect(jobsFor({ ...BUSY, energy: 10 }).map((t) => t.id)).toEqual(["fill-barns", "fill-coops", "fill-dogs", "take-smelters", "take-creameries", "water"]);
    expect(jobsFor({ ...BUSY, energy: 0 })).toEqual([]);
  });

  it("one toast for all it brought back, one for what it did, each refusal once", () => {
    const milk = { icon: "m", name: "Milk", quantity: 2 };
    expect(toastsOfAll([
      { did: { verb: "Filled", count: 1, one: "trough" } }, { did: { verb: "Filled", count: 2, one: "trough" }, refused: "No." },
      { got: [milk] }, { got: [milk, { icon: "s", name: "Stone", quantity: 1 }] }, { nothing: "No finds." }, { did: { verb: "Watered", count: 1, one: "plant" }, refused: "No." },
    ])).toEqual([
      { text: "+4 Milk, +1 Stone", finds: [{ icon: "m", count: "×4" }, { icon: "s", count: "×1" }] },
      { text: "Filled 3 troughs, watered 1 plant" },
      { text: "No." },
    ]);
    expect(toastsOfAll([{ nothing: "No finds." }])).toEqual([{ text: "No finds." }]);
    expect(toastsOfAll([])).toEqual([]);
  });
});

describe("TODO-1, TODO-4: the page", () => {
  const STATS = { energy: { current: 1000, max: 1000 }, health: { current: 10, max: 10 } };
  const AFTER = { energy: { current: 900, max: 1000 }, health: { current: 10, max: 10 } };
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
      const said = await answer(body);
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
    expect(rows).toHaveLength(4);
    expect(rows[1]!.querySelector("img")).toHaveAttribute("src", "/icons/menu-mining.png");
    expect(within(rows[1]!).getAllByRole("button")).toHaveLength(1);
    await press("Go: Mine in Pebblepick Tunnel");
    expect(p.onGo).toHaveBeenCalledWith("tunnel");
  });

  it("FARMUI-20: buttons that do something wait for a fresh farm; Go doesn't", () => {
    page(BUSY, {}, { fresh: false });
    expect(screen.getByRole("button", { name: "Water all: Water your crops" })).toBeDisabled();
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

  it("FARM-8: Water all is one request, and says what the plants gave", async () => {
    const p = page({ ...QUIET, plots: plots({ thirsty: 3 }) }, {
      "POST /field/all": () => ({ plots: [{ ...plots().plots[0], slots: [] }], items: bag({ strawberry: 2 }), stats: AFTER, slots: 3, crops: 2, fruit: bag({ strawberry: 2 }) }),
    });
    await press("Water all: Water your crops");
    await gone("Water all: Water your crops");
    expect(p.posts.map((x) => x.body)).toEqual([{ action: "water" }]);
    expect(p.onToast.mock.calls.flat().map((t) => t.text)).toEqual(["+2 Strawberry", "Watered 3 plants"]);
    expect(p.onItems).toHaveBeenCalledWith(bag({ strawberry: 2 }));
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
    const farm = { ...QUIET, items: bag({ feed: 5 }), plots: plots({ thirsty: 1 }), barns: [building(1, 1, animal("a"))], dogs: fakeKennels([dog("d", { trough: 0 })]), smelters: { ...BUSY.smelters!, smelters: [BUSY.smelters!.smelters[0]!] } };
    const p = page(farm, {
      "POST /field/all": refused, "/plots": () => plots(),
      "POST /cows/milkings": refused, "/barns": () => barnsAnswer(1, true),
      "POST /dogs/troughs": refused, "POST /dogs/adventures": refused, "/dogs": () => fakeKennels([dog("d", { trough: p.posts.length > 3 ? 1 : 0, wentToday: p.posts.length > 4 })]),
      "POST /smelters/ingots": refused, "/smelters": () => ({ smelters: [], nextCost: {} }),
    });
    for (const name of ["Water all: Water your crops", "Milk all: Milk the cows", "Take all: Empty the smelters", "Fill all: Fill the kennel troughs", "Send all: Send the dogs on adventures"]) {
      await press(name);
      await gone(name);
    }
    expect(p.onToast.mock.calls.map(([t]) => t.text)).toEqual(Array(5).fill("The server's words."));
    expect(p.onOffline).not.toHaveBeenCalled();
  });

  describe("TODO-8: Handle all", () => {
    const handleAll = () => screen.getByRole("button", { name: /^Handle all/ });
    const TIRED = (current: number) => ({ ...AFTER, energy: { current, max: 100 } });

    it("sits above the rows with how many jobs there are, waits for a fresh farm, and isn't there with nothing to do", () => {
      page(BUSY, {}, { fresh: false });
      expect(handleAll()).toHaveTextContent("Handle all9 jobs");
      expect(handleAll()).toBeDisabled();
      expect(handleAll().compareDocumentPosition(screen.getByRole("list", { name: "Todos" }))).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
      cleanup();
      page(QUIET, {});
      expect(screen.queryByRole("button", { name: /^Handle all/ })).not.toBeInTheDocument();
    });

    it("spins and names the job it's on, does each in order, then says it all at once, fruit too", async () => {
      let milk!: () => void;
      const milked = new Promise<void>((done) => (milk = done));
      const farm = { ...QUIET, items: bag({ feed: 5 }), plots: plots({ thirsty: 3 }), barns: [building(1, 0, animal("a"))] };
      let left = { thirsty: 3 };
      const p = page(farm, {
        "POST /barns/troughs": () => ({ ...barnsAnswer(1, false), stats: TIRED(99), items: bag({ feed: 4 }) }),
        "POST /cows/milkings": () => milked.then(() => ({ ...barnsAnswer(1, true), stats: TIRED(98), items: bag({ feed: 4, milk: 1 }), milked: [{ cowId: "a", milk: true }] })) as never,
        "/barns": () => barnsAnswer(1, p.posts.length > 1),
        "/plots": () => plots(left),
        "POST /field/all": () => {
          left = { ...left, thirsty: 0 };
          return { plots: [{ ...plots(left).plots[0], slots: [] }], items: [], stats: AFTER, slots: 3, crops: 2, fruit: bag({ strawberry: 2 }) };
        },
      });
      await userEvent.click(handleAll());
      const working = await screen.findByRole("button", { name: /^Working…\s*Milk the cows/ });
      expect(working).toHaveAttribute("aria-busy", "true");
      expect(within(working).getByTestId("auto-arrows")).toHaveClass("auto-turn");
      expect(screen.getByRole("button", { name: "Water all: Water your crops" })).toBeDisabled();
      await userEvent.click(working); // a second tap starts nothing
      milk();
      await waitFor(() => expect(p.onToast).toHaveBeenCalled());
      expect(p.posts.map((x) => [x.url, x.body.action])).toEqual([["/barns/troughs", undefined], ["/cows/milkings", undefined], ["/field/all", "water"]]);
      expect(p.onToast.mock.calls.map(([t]) => t.text)).toEqual(["+1 Milk, +2 Strawberry", "Filled 1 trough, watered 3 plants"]);
      expect(p.onStats).toHaveBeenLastCalledWith(AFTER);
      expect(screen.queryByTestId("auto-arrows")).not.toBeInTheDocument();
    });

    it("a refusal doesn't stop it", async () => {
      const p = page({ ...QUIET, items: bag({ feed: 5 }), plots: plots({ thirsty: 2 }), barns: [building(1, 0, animal("a", { done: true }))] }, {
        "POST /barns/troughs": refused, "/barns": () => barnsAnswer(1, true),
        "POST /field/all": () => ({ plots: [{ ...plots().plots[0], slots: [] }], items: [], stats: AFTER, slots: 2, crops: 0, fruit: [] }),
      });
      await userEvent.click(handleAll());
      await waitFor(() => expect(p.onToast.mock.calls.flat().map((t) => t.text)).toEqual(["Watered 2 plants", "The server's words."]));
    });

    it("stops when the energy from the last answer runs out", async () => {
      const p = page({ ...QUIET, items: bag({ feed: 5 }), plots: plots({ thirsty: 2 }), barns: [building(1, 0, animal("a", { done: true }))] }, {
        "POST /barns/troughs": () => ({ ...barnsAnswer(1, true), stats: TIRED(0), items: [] }),
        "/barns": () => barnsAnswer(1, true),
      });
      await userEvent.click(handleAll());
      await waitFor(() => expect(p.onToast).toHaveBeenCalledWith({ text: "Filled 1 trough" }));
      expect(p.posts).toHaveLength(1);
    });

    it("a lost connection goes offline", async () => {
      const p = page({ ...QUIET, plots: plots({ thirsty: 1 }) }, {});
      await userEvent.click(handleAll());
      await waitFor(() => expect(p.onOffline).toHaveBeenCalled());
    });
  });

  it("a lost connection goes offline", async () => {
    const p = page({ ...QUIET, plots: plots({ thirsty: 1 }) }, {});
    await press("Water all: Water your crops");
    await waitFor(() => expect(p.onOffline).toHaveBeenCalled());
  });
});
