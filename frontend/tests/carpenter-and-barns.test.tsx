import { render, screen, waitFor, within } from "@testing-library/react";
import { forgetKnown } from "../src/known";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "../src/App";
import { BarnScreen, BarnsScreen } from "../src/components/BarnsScreen";
import CarpenterScreen from "../src/components/CarpenterScreen";
import { AQUARIUM_BUILT, BONFIRE_BUILT, CREAMERY_BUILT, KITCHEN_BUILT, SMELTER_BUILT, WALTER_SAYS, WALTER_WALL, WORKBENCH_BUILT } from "../src/carpenter";
import { ALL_ICONS } from "../src/icons";
import { TOWN_BIOS, barnMenu } from "../src/menus";
import { plotsOf } from "./helpers/fakePlots";
import { openPlace, townTiles } from "./helpers/nav";
import { fakeKennels } from "./helpers/fakeKennels";

// Covers docs/design/animals.md (browser side). The server decides costs and barns.

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));
afterEach(() => vi.unstubAllGlobals());

const cost = (n: number) => ({ "oak-wood": 100 * 2 ** (n - 1), stone: 100 * 2 ** (n - 1), gold: 100 * 2 ** (n - 1) });
const barn = (n: number) => ({ barn: n, stalls: [null, null, null, null], trough: 0 });

const BENCH = { "oak-wood": 25, stone: 25, gold: 25 };
type Fake = { bench?: boolean; barns?: number; items?: Record<string, number>; build?: "ok" | "409" | "fail"; barnsFail?: boolean };

function server(fake: Fake = {}) {
  let owned = fake.barns ?? 0;
  let bench = fake.bench ?? false;
  let kitchen = false;
  let smelters = 0;
  let creameries = 0;
  let aquarium = false;
  let bonfire = false;
  const smelting = () => ({ smelters: Array.from({ length: smelters }, (_, i) => ({ smelter: i + 1, ore: null, ready: false })), nextCost: { stone: 50 * 2 ** smelters, gold: 50 * 2 ** smelters } });
  let items = { ...(fake.items ?? {}) };
  const bag = () => Object.entries(items).filter(([, q]) => q > 0).map(([itemId, quantity]) => ({ itemId, quantity }));
  const posts: unknown[] = [];
  const fetch = vi.fn(async (url: string, init?: RequestInit) => {
    if (url === "/api/v1/me") return Response.json({ signedIn: true });
    if (url === "/api/v1/me/character") return Response.json({ character: { userName: "SunnyPeach42", iconId: "fox", date: { dayCount: 0, year: 1, month: "sprong", day: 1 } } });
    if (url === "/api/v1/me/farm") return Response.json({ farm: { name: "Bramble Farm", iconId: "cottage" } });
    if (url === "/api/v1/health") return Response.json({ ok: true, db: true });
    if (url === "/api/v1/me/inventory") return Response.json({ items: bag() });
    if (url === "/api/v1/me/plots") return Response.json(plotsOf([]));
    if (url === "/api/v1/me/mail") return Response.json({ letters: [] });
    if (url === "/api/v1/me/battle") return Response.json({ battle: null });
    if (url === "/api/v1/me/coops") return Response.json({ coops: [], nextCost: cost(1) }); // docs/design/animals.md
    if (url === "/api/v1/me/walter") return Response.json({ prices: [{ itemId: "oak-wood", price: 2 }], stock: [{ itemId: "axe", price: 0 }] }); // docs/design/town.md
    if (url === "/api/v1/me/workbench" && !init?.method) return Response.json({ built: bench, cost: BENCH, recipes: [] });
    if (url === "/api/v1/me/workbench") {
      for (const [k, v] of Object.entries(BENCH)) items[k] = (items[k] ?? 0) - v;
      bench = true;
      return Response.json({ built: true, cost: BENCH, recipes: [], items: bag() }, { status: 201 });
    }
    if (url === "/api/v1/me/kitchen") {
      if (init?.method) kitchen = true;
      return Response.json({ built: kitchen, cost: { "oak-wood": 50, stone: 50, gold: 50 }, recipes: [], items: bag() }, { status: init?.method ? 201 : 200 });
    }
    if (url === "/api/v1/me/smelters") {
      if (init?.method) smelters++;
      return Response.json({ ...smelting(), items: bag() }, { status: init?.method ? 201 : 200 });
    }
    if (url === "/api/v1/me/aquarium") {
      if (init?.method) aquarium = true;
      return Response.json({ built: aquarium, cost: { "oak-wood": 5, glass: 5, gold: 500 }, capacity: 10, fish: [], items: bag() }, { status: init?.method ? 201 : 200 });
    }
    if (url === "/api/v1/me/bonfire") {
      if (init?.method) bonfire = true;
      return Response.json({ built: bonfire, cost: { "oak-wood": 25, gold: 25 }, items: bag() }, { status: init?.method ? 201 : 200 });
    }
    if (url === "/api/v1/me/creameries") {
      if (init?.method) creameries++;
      const each = 50 * 2 ** creameries;
      return Response.json({ creameries: Array.from({ length: creameries }, (_, i) => ({ creamery: i + 1, making: null, ready: false })), nextCost: { "oak-wood": each, stone: each, gold: each }, items: bag() }, { status: init?.method ? 201 : 200 });
    }
    if (url === "/api/v1/me/walter/sales") {
      const sale = JSON.parse(String(init!.body)) as { itemId: string; quantity: number };
      items[sale.itemId]! -= sale.quantity;
      return Response.json({ ...sale, goldEarned: 2 * sale.quantity, items: bag() });
    }
    if (url === "/api/v1/me/dogs") return Response.json(fakeKennels([])); // docs/design/dogs.md
    if (url === "/api/v1/me/barns" && !init?.method) {
      if (fake.barnsFail) return Promise.reject(new Error("down"));
      return Response.json({ barns: Array.from({ length: owned }, (_, i) => barn(i + 1)), nextCost: cost(owned + 1) });
    }
    if (url === "/api/v1/me/barns" && init?.method === "POST") {
      posts.push(JSON.parse(String(init.body)));
      if (fake.build === "fail") return Promise.reject(new Error("down"));
      if (fake.build === "409") return Response.json({ error: { code: "not_enough", message: "You need 40 more Stone." } }, { status: 409 });
      const c = cost(owned + 1);
      for (const [k, v] of Object.entries(c)) items[k] = (items[k] ?? 0) - v;
      owned += 1;
      return Response.json({ barns: Array.from({ length: owned }, (_, i) => barn(i + 1)), nextCost: cost(owned + 1), items: bag() }, { status: 201 });
    }
    throw new Error(`unexpected ${url}`);
  });
  vi.stubGlobal("fetch", fetch);
  return { fetch, posts };
}

const ENOUGH = { "oak-wood": 150, stone: 100, gold: 120 };

describe("ANIMAL-1, ANIMAL-10: Walter Wall", () => {
  it("a town tile after Bonnie; his page, bio and art", async () => {
    server({ items: ENOUGH });
    render(<App />);
    await screen.findByRole("heading", { name: "Todos" });
    const tile = (await townTiles())[5]!;
    expect(tile).toHaveAccessibleName("Nailed It, Carpenter");
    expect(tile.querySelector("img")?.getAttribute("src")).toBe("/icons/shop-walter.png");
    await userEvent.click(tile);
    const bar = screen.getByRole("banner");
    expect(within(bar).getByRole("heading", { name: "Nailed It" })).toBeInTheDocument();
    expect(await screen.findByRole("img", { name: "Walter Wall" })).toBeInTheDocument(); // TOWNUI-2: the person on the card
    expect(WALTER_SAYS.greetings).toContain((await screen.findByTestId("merchant-says")).textContent);
    expect(TOWN_BIOS.walter).toContain("eleven years");
    expect(ALL_ICONS).toEqual(expect.arrayContaining(["person-walter", "menu-barns", "barn-stall", "barn-trough"]));
  });

  it("the cost and what you have; a confirm first; then his built line, a toast, and double next time", async () => {
    const toast = vi.fn();
    const items = vi.fn();
    const { posts } = server({ items: ENOUGH });
    render(<CarpenterScreen onOffline={() => {}} onToast={toast} onItems={items} random={() => 0} />);
    expect(screen.getByRole("status")).toHaveTextContent("Walter is sharpening his pencil…");
    expect(await screen.findByTestId("merchant-says")).toHaveTextContent(WALTER_SAYS.greetings[0]);
    const costs = within(screen.getByRole("list", { name: "Barn cost" })).getAllByRole("listitem").map((li) => li.textContent);
    expect(costs).toEqual(["100 Oak WoodYou have 150", "100 StoneYou have 100", "100 PeachiesYou have 120"]);
    await userEvent.click(screen.getByRole("button", { name: "Build Barn 1" }));
    const sheet = screen.getByRole("dialog", { name: "Build Barn 1?" });
    expect(sheet).toHaveTextContent("Build Barn 1 for 100 Oak Wood, 100 Stone and 100 Peachies?");
    await userEvent.click(within(sheet).getByRole("button", { name: "Build" }));
    expect(await screen.findByText(WALTER_SAYS.built)).toBeInTheDocument();
    expect(posts).toEqual([{ barn: 1 }]);
    expect(toast).toHaveBeenCalledWith({ icon: "/icons/menu-barns.png", text: "Barn 1 built" });
    // The Bag is passed on in an effect, which can run just after his line shows.
    await waitFor(() => expect(items).toHaveBeenLastCalledWith([{ itemId: "oak-wood", quantity: 50 }, { itemId: "gold", quantity: 20 }]));
    expect(screen.getByRole("heading", { name: "Build Barn 2" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Build Barn 2" })).toBeDisabled();
  });

  it("short of something: greyed, says what's missing, and his short line", async () => {
    server({ items: { "oak-wood": 100, stone: 60 }, bench: true });
    render(<CarpenterScreen onOffline={() => {}} />);
    expect(await screen.findByTestId("merchant-says")).toHaveTextContent(WALTER_SAYS.short);
    expect(screen.getByRole("button", { name: "Build Barn 1" })).toBeDisabled();
    const costs = within(screen.getByRole("list", { name: "Barn cost" })).getAllByRole("listitem").map((li) => li.textContent);
    expect(costs).toEqual(["100 Oak WoodYou have 100", "100 StoneYou need 40 more", "100 PeachiesYou need 100 more"]);
  });

  it("Not now builds nothing; a refusal re-reads with his short line; failures go offline", async () => {
    const { posts } = server({ items: ENOUGH, build: "409" });
    const first = render(<CarpenterScreen onOffline={() => {}} random={() => 0} />);
    await userEvent.click(await first.findByRole("button", { name: "Build Barn 1" }));
    await userEvent.click(first.getByRole("button", { name: "Not now" }));
    await waitFor(() => expect(first.queryByRole("dialog")).not.toBeInTheDocument());
    expect(posts).toEqual([]);
    await userEvent.click(first.getByRole("button", { name: "Build Barn 1" }));
    await userEvent.click(first.getByRole("button", { name: "Build" }));
    expect(await first.findByText(WALTER_SAYS.short)).toBeInTheDocument();
    first.unmount();

    const offline = vi.fn();
    server({ items: ENOUGH, build: "fail" });
    const second = render(<CarpenterScreen onOffline={offline} />);
    await userEvent.click(await second.findByRole("button", { name: "Build Barn 1" }));
    await userEvent.click(second.getByRole("button", { name: "Build" }));
    await waitFor(() => expect(offline).toHaveBeenCalled());
    second.unmount();

    const offline2 = vi.fn();
    server({ barnsFail: true });
    render(<CarpenterScreen onOffline={offline2} />);
    await waitFor(() => expect(offline2).toHaveBeenCalled());
  });
});

describe("COOK-1, SMELT-1: Walter's kitchen and smelters", () => {
  it("a kitchen once; smelters one after another, for Stone and Peachies, doubling", async () => {
    const toast = vi.fn();
    server({ items: ENOUGH });
    render(<CarpenterScreen onOffline={() => {}} onToast={toast} random={() => 0} />);
    await userEvent.click(await screen.findByRole("button", { name: "Build Kitchen" }));
    await userEvent.click(within(screen.getByRole("dialog", { name: "Build Kitchen?" })).getByRole("button", { name: "Build" }));
    expect(await screen.findByText(KITCHEN_BUILT)).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Build Kitchen" })).not.toBeInTheDocument();
    const costs = within(screen.getByRole("list", { name: "Smelter cost" })).getAllByRole("listitem");
    expect(costs.map((li) => li.textContent)).toEqual(["50 StoneYou have 100", "50 PeachiesYou have 120"]);
    await userEvent.click(screen.getByRole("button", { name: "Build Smelter 1" }));
    const sheet = screen.getByRole("dialog", { name: "Build Smelter 1?" });
    expect(sheet).toHaveTextContent("Build Smelter 1 for 50 Stone and 50 Peachies?");
    await userEvent.click(within(sheet).getByRole("button", { name: "Build" }));
    expect(await screen.findByText(SMELTER_BUILT)).toBeInTheDocument();
    expect(toast).toHaveBeenLastCalledWith({ icon: "/icons/menu-smelters.png", text: "Smelter 1 built" });
    expect(await screen.findByRole("heading", { name: "Build Smelter 2" })).toBeInTheDocument();
    expect(screen.getByRole("list", { name: "Smelter cost" })).toHaveTextContent("100 Stone");
  });
});

describe("CREAM-1: Walter's creameries", () => {
  it("one after another, for Oak Wood, Stone and Peachies, doubling", async () => {
    server({ items: ENOUGH });
    render(<CarpenterScreen onOffline={() => {}} random={() => 0} />);
    await userEvent.click(await screen.findByRole("button", { name: "Build Creamery 1" }));
    const sheet = screen.getByRole("dialog", { name: "Build Creamery 1?" });
    expect(sheet).toHaveTextContent("Build Creamery 1 for 50 Oak Wood, 50 Stone and 50 Peachies?");
    await userEvent.click(within(sheet).getByRole("button", { name: "Build" }));
    expect(await screen.findByText(CREAMERY_BUILT)).toBeInTheDocument();
    expect(screen.getByRole("list", { name: "Creamery cost" })).toHaveTextContent("100 Oak Wood");
  });
});

describe("AQUA-1, AQUAUI-1: Walter's aquarium", () => {
  it("built once, for Oak Wood, Glass and Peachies; its tile shows, and its page has its own banner", async () => {
    forgetKnown();
    server({ items: { "oak-wood": 30, glass: 20, gold: 600 } });
    render(<App />);
    await screen.findByRole("heading", { name: "Todos" });
    const tile = () => within(screen.getByTestId("launcher")).queryByRole("button", { name: "Aquarium", hidden: true });
    await openPlace("Nailed It, Carpenter");
    const costs = within(await screen.findByRole("list", { name: "Aquarium cost" })).getAllByRole("listitem");
    expect(costs.map((li) => li.textContent)).toEqual(["5 Oak WoodYou have 30", "5 GlassYou have 20", "500 PeachiesYou have 600"]);
    expect(tile()).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Build Aquarium" }));
    const sheet = screen.getByRole("dialog", { name: "Build Aquarium?" });
    expect(sheet).toHaveTextContent("Build Aquarium for 5 Oak Wood, 5 Glass and 500 Peachies?");
    await userEvent.click(within(sheet).getByRole("button", { name: "Build" }));
    expect(await screen.findByText(AQUARIUM_BUILT)).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Build Aquarium" })).not.toBeInTheDocument();
    await waitFor(() => expect(tile()).toBeInTheDocument());
    await openPlace("Aquarium");
    expect(await screen.findByText("0 of 10 fish · No fish in your Bag")).toBeInTheDocument(); // AQUAUI-2
    expect(screen.getByTestId("location-banner").querySelector("img")).toHaveAttribute("src", "/farm/aquarium-banner.webp");
    expect(screen.getByTestId("page-curve")).toBeInTheDocument(); // SHELL-21
    // SHELL-22: the page never scrolls, and the tank takes the room that's left; the next page scrolls again.
    const main = () => screen.getByTestId("page-header").parentElement!;
    expect(main().className).toContain("overflow-hidden");
    for (let el = screen.getByTestId("tank").parentElement!; el !== main(); el = el.parentElement!) expect(el.className).toMatch(/(^| )flex-1( |$)/); // all the way down
    await openPlace("Nailed It, Carpenter");
    expect(main().className).not.toContain("overflow-hidden");
  });
});

describe("FIRE-1, FIREUI-1, SHELL-17, SHELL-21, SHELL-22: Walter's bonfire", () => {
  it("built once, for Oak Wood and Peachies; its tile shows, and its page has its own banner and stays still", async () => {
    forgetKnown();
    server({ items: { "oak-wood": 30, gold: 40 } });
    render(<App />);
    await screen.findByRole("heading", { name: "Todos" });
    const tile = () => within(screen.getByTestId("launcher")).queryByRole("button", { name: "Bonfire", hidden: true });
    await openPlace("Nailed It, Carpenter");
    const costs = within(await screen.findByRole("list", { name: "Bonfire cost" })).getAllByRole("listitem");
    expect(costs.map((li) => li.textContent)).toEqual(["25 Oak WoodYou have 30", "25 PeachiesYou have 40"]);
    expect(tile()).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Build Bonfire" }));
    const sheet = screen.getByRole("dialog", { name: "Build Bonfire?" });
    expect(sheet).toHaveTextContent("Build Bonfire for 25 Oak Wood and 25 Peachies?");
    await userEvent.click(within(sheet).getByRole("button", { name: "Build" }));
    expect(await screen.findByText(BONFIRE_BUILT)).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Build Bonfire" })).not.toBeInTheDocument();
    await waitFor(() => expect(tile()).toBeInTheDocument());
    await openPlace("Bonfire");
    const fire = await screen.findByTestId("bonfire");
    expect(screen.getByTestId("location-banner").querySelector("img")).toHaveAttribute("src", "/farm/bonfire-banner.webp");
    expect(screen.getByTestId("page-curve")).toBeInTheDocument();
    const main = screen.getByTestId("page-header").parentElement!;
    expect(main.className).toContain("overflow-hidden");
    for (let el = fire.parentElement!; el !== main; el = el.parentElement!) expect(el.className).toMatch(/(^| )flex-1( |$)/); // all the way down
  });
});

describe("CRAFT-1, TOWN-2, TOWNUI-7: Walter's workbench and lumber yard", () => {
  it("builds a workbench once, after asking, and then stops offering it", async () => {
    const toast = vi.fn();
    server({ items: ENOUGH });
    render(<CarpenterScreen onOffline={() => {}} onToast={toast} />);
    expect((await screen.findAllByRole("heading", { level: 2 })).map((h) => h.textContent)).toEqual(["Build Workbench", "Build Kitchen", "Build Smelter 1", "Build Creamery 1", "Build Barn 1", "Build Coop 1", "Build Kennel 1", "Build Aquarium", "Build Bonfire"]);
    await userEvent.click(screen.getByRole("button", { name: "Build Workbench" }));
    const sheet = screen.getByRole("dialog", { name: "Build Workbench?" });
    expect(sheet).toHaveTextContent("Build Workbench for 25 Oak Wood, 25 Stone and 25 Peachies?");
    await userEvent.click(within(sheet).getByRole("button", { name: "Build" }));
    expect(await screen.findByText(WORKBENCH_BUILT)).toBeInTheDocument();
    expect(toast).toHaveBeenCalledWith({ icon: "/icons/menu-workbench.png", text: "Workbench built" });
    expect(screen.queryByRole("heading", { name: "Build Workbench" })).not.toBeInTheDocument();
  });

  it("buys wood on his Sell tab, and the builds know at once", async () => {
    server({ items: ENOUGH });
    render(<CarpenterScreen onOffline={() => {}} />);
    await userEvent.click(await screen.findByRole("tab", { name: "Sell" }));
    const all = await screen.findByRole("button", { name: "All Oak Wood" });
    await waitFor(() => expect(all).toBeEnabled());
    await userEvent.click(all);
    await userEvent.click(screen.getByRole("button", { name: "Sell 150 for 300 Peachies" }));
    expect(await screen.findByText(WALTER_WALL.empty)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("tab", { name: "Buy" }));
    expect(screen.getByRole("button", { name: "Build Workbench" })).toBeDisabled();
    expect(within(screen.getByRole("list", { name: "Workbench cost" })).getByText("You need 25 more")).toBeInTheDocument();
  });
});

describe("ANIMAL-3 ANIMAL-9 ANIMALUI-4 ANIMALUI-5 ANIMALUI-6 ANIMALUI-7 ANIMALUI-11 ANIMALUI-12 ANIMALUI-13 ANIMALUI-14: barns on the farm", () => {
  it("SHELL-17: no Barns or Creamery tile until Walter builds one, and then at once", async () => {
    forgetKnown();
    server({ items: ENOUGH });
    render(<App />);
    await screen.findByRole("heading", { name: "Todos" });
    await openPlace("Nailed It, Carpenter");
    const build = async (name: string) => {
      await userEvent.click(await screen.findByRole("button", { name: `Build ${name}` }));
      await userEvent.click(within(screen.getByRole("dialog", { name: `Build ${name}?` })).getByRole("button", { name: "Build" }));
    };
    const tile = (name: string) => within(screen.getByTestId("launcher")).queryByRole("button", { name, hidden: true });
    await screen.findByRole("button", { name: "Build Barn 1" });
    expect([tile("Barns"), tile("Creamery")]).toEqual([null, null]);
    await build("Creamery 1");
    await waitFor(() => expect(tile("Creamery")).toBeInTheDocument());
    expect(tile("Barns")).toBeNull();
    await build("Barn 1");
    await waitFor(() => expect(tile("Barns")).toBeInTheDocument());
  });

  it("ANIMALUI-1 ANIMALUI-2 ANIMALUI-3 ANIMALUI-8: expands every barn, its stalls, and trough on one page", async () => {
    server({ barns: 2 });
    render(<App />);
    await screen.findByRole("heading", { name: "Todos" });
    await openPlace("Barns");
    expect(await screen.findByRole("heading", { name: "Barn 1" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Barn 2" })).toBeInTheDocument();
    const stalls = await screen.findAllByRole("list", { name: "Stalls" });
    expect(stalls).toHaveLength(2);
    expect(stalls.flatMap((list) => within(list).getAllByRole("listitem"))).toHaveLength(8);
    expect(screen.getAllByRole("heading", { name: "Feeding trough" })).toHaveLength(2);
    // ANIMAL-13: how feeding works, with the Ranching chance when it is known.
    expect(screen.getAllByText(/^Fill takes 1 feed and 1 energy\. A fed cow gives milk (\d+% of the time \(your Ranching chance\)|at your Ranching chance)\.$/)).toHaveLength(2);
    expect(screen.getByRole("button", { name: "Add Barn" })).toBeInTheDocument();
  });

  it("one barn reads \"1 barn\" on the farm page; loading and failures", async () => {
    server({ barns: 1 });
    render(<App />);
    await screen.findByRole("heading", { name: "Todos" });
    await openPlace("Farm");
    expect(await screen.findByText(/^1 barn · /)).toBeInTheDocument();

    forgetKnown(); // DS-15: with nothing read yet, the page says it's loading
    const offline = vi.fn();
    server({ barnsFail: true });
    const list = render(<BarnsScreen onOpen={() => {}} onOffline={offline} />);
    expect(list.getByRole("status")).toHaveTextContent("Opening the barn doors…");
    await waitFor(() => expect(offline).toHaveBeenCalled());
    list.unmount();
    const one = render(<BarnScreen barn={1} onOffline={offline} />);
    expect(one.getByRole("status")).toHaveTextContent("Opening the barn doors…");
    expect(barnMenu(3).name).toBe("Barn 3");
  });
});
