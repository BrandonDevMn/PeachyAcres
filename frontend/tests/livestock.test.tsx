import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { BarnView, Cow } from "@shared/types";
import App from "../src/App";
import { townTiles, openTab } from "./helpers/nav";
import { BARNS, BarnScreen, ConsolidatedBuildingsScreen, cowState } from "../src/components/BarnsScreen";
import CowShop from "../src/components/CowShop";
import { ALL_ICONS } from "../src/icons";
import { DAISY_COWS, DAISY_GRAZER } from "../src/merchants";
import { plotsOf } from "./helpers/fakePlots";
import { fakeKennels } from "./helpers/fakeKennels";
import { asksForEnergy } from "./helpers/energy";

// Covers docs/design/animals.md (browser side). The server decides feeding, rolls and prices.

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));
afterEach(() => vi.unstubAllGlobals());

const STATS = { energy: { current: 500, max: 1000 }, health: { current: 10, max: 10 } };
const cow = (id: string, name: string, more: Partial<Cow> = {}): Cow => ({ id, name, fed: false, milkedToday: false, ...more });
const barn = (n: number, stalls: (Cow | null)[], trough = 0): BarnView => ({ barn: n, stalls: [...stalls, null, null, null, null].slice(0, 4), trough });
const COST = { "wood-planks": 200, stone: 200, gold: 200 };

type Fake = {
  barns?: BarnView[];
  items?: { itemId: string; quantity: number }[];
  answers?: Record<string, () => Response | Promise<Response>>;
};

function server(fake: Fake = {}) {
  let barns = fake.barns ?? [];
  const posts: { url: string; body: unknown }[] = [];
  const fetch = vi.fn(async (url: string, init?: RequestInit) => {
    if (init?.method === "POST") posts.push({ url, body: init.body ? JSON.parse(String(init.body)) : undefined });
    const key = `${init?.method ?? "GET"} ${url}`;
    if (fake.answers?.[key]) {
      const res = await fake.answers[key]!();
      const body = res.ok ? ((await res.clone().json()) as { barns?: BarnView[] }) : null;
      if (body?.barns) barns = body.barns;
      return res;
    }
    if (url === "/api/v1/me") return Response.json({ signedIn: true });
    if (url === "/api/v1/me/character") return Response.json({ character: { userName: "SunnyPeach42", iconId: "fox", stats: STATS, date: { dayCount: 3, year: 1, month: "sprong", day: 4 } } });
    if (url === "/api/v1/me/farm") return Response.json({ farm: { name: "Bramble Farm", iconId: "cottage" } });
    if (url === "/api/v1/health") return Response.json({ ok: true, db: true });
    if (url === "/api/v1/me/inventory") return Response.json({ items: fake.items ?? [] });
    if (url === "/api/v1/me/plots") return Response.json(plotsOf([]));
    if (url === "/api/v1/me/mail") return Response.json({ letters: [] });
    if (url === "/api/v1/me/battle") return Response.json({ battle: null });
    if (url === "/api/v1/me/barns") return Response.json({ barns, nextCost: COST });
    if (url === "/api/v1/me/coops") return Response.json({ coops: [], nextCost: COST }); // docs/design/animals.md
    if (url === "/api/v1/me/dogs") return Response.json(fakeKennels([])); // docs/design/dogs.md
    if (url === "/api/v1/me/daisy") return Response.json({ prices: [{ itemId: "milk", price: 20 }], stock: [{ itemId: "milk-pail", price: 0 }, { itemId: "feed", price: 1 }] });
    throw new Error(`unexpected ${key}`);
  });
  vi.stubGlobal("fetch", fetch);
  return { fetch, posts };
}

const refuse = (code: string, message: string) => () => Response.json({ error: { code, message } }, { status: 409 });

describe("ANIMAL-10, TOWN-6: Daisy Grazer", () => {
  it("a town tile; her shop sells the pail and feed, buys milk; cows below", async () => {
    server({ barns: [barn(1, [])], items: [{ itemId: "gold", quantity: 300 }, { itemId: "milk", quantity: 2 }] });
    render(<App />);
    await screen.findByRole("heading", { name: "Todos" });
    const tile = (await townTiles())[7]!;
    expect(tile).toHaveAccessibleName("The Moo-tique, Farm animals");
    expect(tile.querySelector("img")?.getAttribute("src")).toBe("/icons/shop-daisy.png");
    await userEvent.click(tile);
    const bar = screen.getByRole("banner");
    expect(within(bar).getByRole("heading", { name: "The Moo-tique" })).toBeInTheDocument();
    expect(DAISY_GRAZER.greetings).toContain((await screen.findByTestId("merchant-says")).textContent);
    expect(await screen.findByRole("heading", { name: "Cows" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Buy a cow" })).toBeEnabled();
    await userEvent.click(screen.getByRole("button", { name: "Sell to Daisy" }));
    expect(within(await screen.findByRole("list", { name: "Your milk" })).getByRole("button", { name: "Milk, 2" })).toBeInTheDocument();
    expect(ALL_ICONS).toEqual(expect.arrayContaining(["person-daisy", "animal-cow", "barn-trough-full", "item-milk-pail", "item-feed", "item-milk"]));
  });

  it("buying a cow: Daisy's line, a toast, the Peachies follows", async () => {
    const items = vi.fn();
    const toast = vi.fn();
    const { posts } = server({
      barns: [barn(1, [])],
      items: [{ itemId: "gold", quantity: 300 }],
      answers: {
        "POST /api/v1/me/cows": () =>
          Response.json(
            { barns: [barn(1, [cow("c1", "Pudding")])], nextCost: COST, items: [{ itemId: "gold", quantity: 50 }], cow: { ...cow("c1", "Pudding"), barn: 1, stall: 1 } },
            { status: 201 },
          ),
      },
    });
    render(<CowShop onOffline={() => {}} onItems={items} onToast={toast} />);
    await userEvent.click(await screen.findByRole("button", { name: "Buy a cow" }));
    await userEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Buy" }));
    expect(await screen.findByTestId("cow-says")).toHaveTextContent(DAISY_COWS.bought);
    expect(posts).toEqual([{ url: "/api/v1/me/cows", body: {} }]);
    expect(toast).toHaveBeenCalledWith({ icon: "/icons/animal-cow.png", text: "Pudding moved into Barn 1" });
    expect(items).toHaveBeenCalledWith([{ itemId: "gold", quantity: 50 }]);
    expect(screen.getByRole("button", { name: "Buy a cow" })).toBeDisabled(); // 50 Peachies left
  });

  it("no barn, full barns, too little Peachies: greyed with why", async () => {
    server({ barns: [], items: [{ itemId: "gold", quantity: 300 }] });
    const a = render(<CowShop onOffline={() => {}} />);
    expect(await a.findByTestId("cow-says")).toHaveTextContent("Build a barn first. Walter Wall builds them.");
    expect(a.getByRole("button", { name: "Buy a cow" })).toBeDisabled();
    a.unmount();
    server({ barns: [barn(1, [cow("a", "A1a"), cow("b", "B1b"), cow("c", "C1c"), cow("d", "D1d")])], items: [{ itemId: "gold", quantity: 300 }] });
    const b = render(<CowShop onOffline={() => {}} />);
    expect(await b.findByTestId("cow-says")).toHaveTextContent(DAISY_COWS.full);
    b.unmount();
    server({ barns: [barn(1, [])], items: [] });
    render(<CowShop onOffline={() => {}} />);
    expect(await screen.findByTestId("cow-says")).toHaveTextContent("You need 250 Peachies");
  });

  it("a refusal shows the server's words and re-reads; failures go offline", async () => {
    server({ barns: [barn(1, [])], items: [{ itemId: "gold", quantity: 300 }], answers: { "POST /api/v1/me/cows": refuse("barns_full", "That stall was just taken. Try again.") } });
    const a = render(<CowShop onOffline={() => {}} />);
    await userEvent.click(await a.findByRole("button", { name: "Buy a cow" }));
    await userEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Buy" }));
    expect(await a.findByText("That stall was just taken. Try again.")).toBeInTheDocument();
    a.unmount();
    const offline = vi.fn();
    server({ barns: [barn(1, [])], items: [{ itemId: "gold", quantity: 300 }], answers: { "POST /api/v1/me/cows": () => new Response("", { status: 500 }) } });
    const b = render(<CowShop onOffline={offline} />);
    await userEvent.click(await b.findByRole("button", { name: "Buy a cow" }));
    await userEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Buy" }));
    await waitFor(() => expect(offline).toHaveBeenCalled());
    b.unmount();
    const offline2 = vi.fn();
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new Error("down"))));
    render(<CowShop onOffline={offline2} />);
    await waitFor(() => expect(offline2).toHaveBeenCalled());
  });
});

describe("ANIMAL-9: a barn with cows", () => {
  const BARN = [barn(1, [cow("c1", "Bessie", { fed: true }), cow("c2", "Mabel"), cow("c3", "Dottie", { milkedToday: true })]), barn(2, [])];
  const show = (fake: Fake = {}) => {
    const props = { onStats: vi.fn(), onItems: vi.fn(), onToast: vi.fn(), onOffline: vi.fn() };
    const s = server({ barns: BARN, ...fake });
    render(<BarnScreen barn={1} {...props} />);
    return { ...props, ...s };
  };

  it("each cow's name and state; empty stalls; the trough; no Milk all of its own (ANIMALUI-5)", async () => {
    show();
    const stalls = await screen.findByRole("list", { name: "Stalls" });
    expect(within(stalls).getAllByRole("listitem").map((li) => li.textContent)).toEqual([
      "BessieFed · ready to milk",
      "MabelNot fed last night",
      "DottieMilked today",
      "Stall 4Empty stall",
    ]);
    expect(stalls.querySelector("img")?.getAttribute("src")).toBe("/icons/animal-cow.png");
    expect(screen.queryByRole("button", { name: /Milk all/ })).not.toBeInTheDocument();
    expect(screen.getByText("Empty")).toBeInTheDocument();
    expect(cowState(cow("x", "X", { fed: true, milkedToday: true }))).toBe("Milked today");
  });

  it("one cow's sheet: Milk (no milk this time), Rename, Move", async () => {
    const milkAnswer = { barns: [barn(1, [cow("c1", "Bessie", { fed: true, milkedToday: true }), cow("c2", "Mabel"), cow("c3", "Dottie", { milkedToday: true })]), barn(2, [])], nextCost: COST, stats: STATS, items: [], milked: [{ cowId: "c1", milk: false }] };
    const renamed = { barns: [barn(1, [cow("c1", "Bessie", { fed: true }), cow("c2", "Moo Moo"), cow("c3", "Dottie", { milkedToday: true })]), barn(2, [])], nextCost: COST };
    const moved = { barns: [barn(1, [null, cow("c3", "Dottie", { milkedToday: true }), null]), barn(2, [cow("c2", "Moo Moo")])], nextCost: COST };
    const p = show({
      answers: {
        "POST /api/v1/me/cows/milkings": () => Response.json(milkAnswer),
        "POST /api/v1/me/cows/names": () => Response.json(renamed),
        "POST /api/v1/me/cows/moves": () => Response.json(moved),
      },
    });
    await userEvent.click(within(await screen.findByRole("list", { name: "Stalls" })).getByRole("button", { name: /Bessie/ }));
    await userEvent.click(within(screen.getByRole("dialog", { name: "Bessie" })).getByRole("button", { name: "Milk (60 energy)" }));
    expect(await screen.findByText("No milk this time.")).toBeInTheDocument();
    expect(p.posts.at(-1)).toEqual({ url: "/api/v1/me/cows/milkings", body: { cowId: "c1" } });
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    await userEvent.click(within(screen.getByRole("list", { name: "Stalls" })).getByRole("button", { name: /Mabel/ }));
    const sheet = screen.getByRole("dialog", { name: "Mabel" });
    const box = within(sheet).getByLabelText("Name");
    expect(within(sheet).getByRole("button", { name: "Save name" })).toBeDisabled();
    await userEvent.clear(box);
    await userEvent.type(box, "Mo");
    expect(within(sheet).getByRole("alert")).toHaveTextContent("3 to 20 characters");
    await userEvent.type(box, "o Moo");
    await userEvent.click(within(sheet).getByRole("button", { name: "Save name" }));
    expect(await screen.findByText("Moo Moo it is!")).toBeInTheDocument();
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Move to Barn 2" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(p.posts.at(-1)).toEqual({ url: "/api/v1/me/cows/moves", body: { cowId: "c2", barn: 2 } });
    expect(within(screen.getByRole("list", { name: "Stalls" })).queryByText("Moo Moo")).not.toBeInTheDocument();
  });

  it("a milked cow's sheet says so; with nowhere to move, it says that too", async () => {
    server({ barns: [barn(1, [cow("c3", "Dottie", { milkedToday: true })])] });
    render(<BarnScreen barn={1} onOffline={() => {}} />);
    await userEvent.click(within(await screen.findByRole("list", { name: "Stalls" })).getByRole("button", { name: /Dottie/ }));
    const sheet = screen.getByRole("dialog", { name: "Dottie" });
    expect(within(sheet).getByRole("button", { name: "Milked today" })).toBeDisabled();
    expect(sheet).toHaveTextContent("No other barn has room to move to.");
  });

  it("filling the trough: full, energy and Bag follow", async () => {
    const full = { barns: [barn(1, BARN[0]!.stalls, 1), barn(2, [])], nextCost: COST, stats: STATS, items: [{ itemId: "feed", quantity: 2 }] };
    const p = show({ answers: { "POST /api/v1/me/barns/troughs": () => Response.json(full) } });
    await userEvent.click(await screen.findByRole("button", { name: "Fill" }));
    expect(await screen.findByText("Full: the cows eat tonight")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Fill" })).toBeDisabled();
    expect(p.posts).toEqual([{ url: "/api/v1/me/barns/troughs", body: { barn: 1 } }]);
    expect(p.onItems).toHaveBeenCalledWith([{ itemId: "feed", quantity: 2 }]);
  });

  it("refusals and failures", async () => {
    show({ answers: { "POST /api/v1/me/barns/troughs": refuse("no_feed", "You need feed. Daisy sells it in Peachyville.") } });
    await userEvent.click(await screen.findByRole("button", { name: "Fill" }));
    expect(await screen.findByText("You need feed. Daisy sells it in Peachyville.")).toBeInTheDocument();
  });

  it("a refused rename shows why; failures go offline", async () => {
    const p = show({
      answers: {
        "POST /api/v1/me/cows/names": () => Response.json({ error: { code: "invalid_name", message: "Please pick a different name" } }, { status: 400 }),
        "POST /api/v1/me/cows/milkings": () => new Response("", { status: 500 }),
      },
    });
    await userEvent.click(within(await screen.findByRole("list", { name: "Stalls" })).getByRole("button", { name: /Mabel/ }));
    const box = within(screen.getByRole("dialog")).getByLabelText("Name");
    await userEvent.type(box, " Two");
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Save name" }));
    expect(await within(screen.getByRole("dialog")).findByRole("alert")).toHaveTextContent("Please pick a different name");
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Milk (60 energy)" }));
    await waitFor(() => expect(p.onOffline).toHaveBeenCalled());
  });

  it("a failed rename goes offline", async () => {
    const p = show({ answers: { "POST /api/v1/me/cows/names": () => new Response("", { status: 500 }) } });
    await userEvent.click(within(await screen.findByRole("list", { name: "Stalls" })).getByRole("button", { name: /Mabel/ }));
    await userEvent.type(within(screen.getByRole("dialog")).getByLabelText("Name"), " Two");
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Save name" }));
    await waitFor(() => expect(p.onOffline).toHaveBeenCalled());
  });
});

describe("BAG-3: the Bag", () => {
  it("Milk and Feed in Animals; the Milk pail in Tools", async () => {
    const { categoryOf } = await import("../src/itemInfo");
    const { buyerOf } = await import("@shared/selling");
    expect([categoryOf("milk"), categoryOf("feed"), categoryOf("milk-pail")]).toEqual(["animals", "animals", "tools"]);
    expect([buyerOf("milk"), buyerOf("feed")]).toEqual(["daisy", null]);
  });
});

describe("ANIMAL-11: buying an animal asks first", () => {
  it("Buy a cow opens \"Buy a cow for 250 Peachies?\"; Not now buys nothing; Buy buys", async () => {
    const posts: string[] = [];
    server({
      barns: [barn(1, [])],
      items: [{ itemId: "gold", quantity: 300 }],
      answers: {
        "POST /api/v1/me/cows": () => {
          posts.push("cow");
          return refuse("barns_full", "That stall was just taken. Try again.")();
        },
      },
    });
    render(<CowShop onOffline={() => {}} />);
    await userEvent.click(await screen.findByRole("button", { name: "Buy a cow" }));
    const sheet = await screen.findByRole("dialog");
    expect(sheet).toHaveTextContent("Buy a cow for 250 Peachies?");
    expect(sheet).toHaveTextContent("A dairy cow, lives in your barn.");
    await userEvent.click(within(sheet).getByRole("button", { name: "Not now" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(posts).toEqual([]);
    await userEvent.click(screen.getByRole("button", { name: "Buy a cow" }));
    await userEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Buy" }));
    await waitFor(() => expect(posts).toEqual(["cow"]));
  });
});

describe("ANIMALUI-2, ANIMALUI-3, ANIMALUI-4, ANIMALUI-13: the farm-wide buttons do as many as you can pay for", () => {
  const cows = (n: number, from = 0) => Array.from({ length: n }, (_, i) => cow(`c${from + i}`, `Cow ${from + i}`, { fed: true }));
  const energy = (current: number) => ({ ...STATS, energy: { current, max: 1000 } });

  /** Two barns of cows behind a server that milks as far as energy goes, 5 a cow with an Iron pail, like the real one. */
  function farm({ have = 1000, feed = 5, pail = true } = {}) {
    let left = have;
    let feeds = feed;
    const barns = [barn(1, cows(4)), barn(2, cows(4, 4))];
    const items = () => [{ itemId: "feed", quantity: feeds }, ...(pail ? [{ itemId: "iron-milk-pail", quantity: 1 }] : [])];
    const posts: { url: string; body: { barn: number } }[] = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
      if (init?.method !== "POST") return Response.json({ barns, nextCost: COST });
      const body = JSON.parse(String(init.body)) as { barn: number };
      posts.push({ url, body });
      const b = barns[body.barn - 1]!;
      if (url.endsWith("/troughs")) {
        b.trough = 1; feeds -= 1; left -= 10;
        return Response.json({ barns, nextCost: COST, stats: energy(left), items: items() });
      }
      const milked = b.stalls.filter((s) => s && !s.milkedToday).slice(0, Math.floor(left / 50)).map((s) => { s!.milkedToday = true; return { cowId: s!.id, milk: true }; });
      left -= milked.length * 50;
      return Response.json({ barns, nextCost: COST, stats: energy(left), items: items(), milked });
    }));
    const props = { onStats: vi.fn(), onItems: vi.fn(), onOffline: vi.fn(), onToast: vi.fn(), onWalter: vi.fn() };
    render(<ConsolidatedBuildingsScreen kind={BARNS} stats={energy(have)} items={items() as never} {...props} />);
    return { posts, ...props };
  }
  const press = async (label: string) => {
    const button = await screen.findByRole("button", { name: label });
    await waitFor(() => expect(button).toBeEnabled());
    await userEvent.click(button);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(); // FARMUI-5
  };

  it("enough for everyone: every barn", async () => {
    const f = farm();
    await press("Milk all · 8 cows · 400 energy");
    expect(await screen.findByText("8 milks collected.")).toBeInTheDocument();
    expect(f.posts.map((p) => p.body.barn)).toEqual([1, 2]);
  });

  it("310 energy for 8 cows, 50 each: 6 of them, Barn 1 first", async () => {
    const f = farm({ have: 310 });
    await press("Milk all · 6 of 8 cows · 300 energy");
    expect(await screen.findByText("6 milks collected.")).toBeInTheDocument();
    expect(f.onStats).toHaveBeenLastCalledWith(energy(10));
  });

  it("170 energy stops after Barn 1; no energy or no pail says why", async () => {
    const f = farm({ have: 170 });
    await press("Milk all · 3 of 8 cows · 150 energy");
    await screen.findByText("3 milks collected.");
    expect(f.posts).toHaveLength(1);
    cleanup();
    farm({ have: 0 });
    await asksForEnergy(await screen.findByRole("button", { name: "Milk all · Need 50 more energy" }), 50);
    await asksForEnergy(screen.getByRole("button", { name: "Fill all troughs · Need 10 more energy" }), 10);
    await asksForEnergy(screen.getAllByRole("button", { name: "Fill" })[0]!, 10); // one barn's own
    cleanup();
    farm({ pail: false });
    expect(await screen.findByRole("button", { name: "Milk all · Need milk pail" })).toBeDisabled();
  });

  it("1 Feed for 2 troughs fills 1; none says so", async () => {
    const f = farm({ feed: 1 });
    await press("Fill all troughs · 1 of 2 troughs · 1 Feed · 10 energy");
    expect(await screen.findByText("1 trough filled.")).toBeInTheDocument();
    expect(f.posts).toEqual([{ url: "/api/v1/me/barns/troughs", body: { barn: 1 } }]);
    cleanup();
    farm({ feed: 0 });
    expect(await screen.findByRole("button", { name: "Fill all troughs · Need 1 more Feed" })).toBeDisabled();
  });
});
