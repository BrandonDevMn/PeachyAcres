import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { InventoryItem } from "@shared/items";
import type { Dog } from "@shared/types";
import App from "../src/App";
import CarpenterScreen from "../src/components/CarpenterScreen";
import { DogShop, DogsScreen } from "../src/components/DogScreens";
import { DOGS_SAY, fill } from "../src/dogs";
import { fakeKennels } from "./helpers/fakeKennels";
import { openPlace } from "./helpers/nav";
import { asksForEnergy } from "./helpers/energy";

// Covers docs/design/dogs.md (the app); AC-3's rules are the server's.

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));

const STATS = { energy: { current: 90, max: 100 }, health: { current: 10, max: 10 } };
const dog = (over: Partial<Dog> = {}): Dog => ({ id: "d1", name: "Biscuit", coat: "blenheim", wentToday: false, fed: true, trough: 0, ...over });
const kennel = fakeKennels;

const three = ["d7", "d8", "d9"].map((id) => dog({ id }));

type Answers = Record<string, (init?: RequestInit) => Response>;
function server(answers: Answers) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const key = `${init?.method ?? "GET"} ${url}`;
      const answer = answers[key];
      if (!answer) throw new Error(`unexpected ${key}`);
      return answer(init);
    }),
  );
}

afterEach(() => vi.unstubAllGlobals());

describe("DOG-1: Walter builds kennels", () => {
  it("a Kennel card with his words, 50 Oak Wood, 50 Stone and 50 Peachies, a confirm, then his built line", async () => {
    let built = false;
    server({
      "GET /api/v1/me/barns": () => Response.json({ barns: [], nextCost: { "oak-wood": 100, stone: 100, gold: 100 } }),
      "GET /api/v1/me/coops": () => Response.json({ coops: [], nextCost: { "oak-wood": 100, stone: 100, gold: 100 } }),
      "GET /api/v1/me/walter": () => Response.json({ prices: [], stock: [] }),
      "GET /api/v1/me/workbench": () => Response.json({ built: true, cost: { "oak-wood": 25, stone: 25, gold: 25 }, recipes: [] }),
      "GET /api/v1/me/kitchen": () => Response.json({ built: true, cost: { "oak-wood": 50, stone: 50, gold: 50 }, recipes: [] }),
      "GET /api/v1/me/aquarium": () => Response.json({ built: false, cost: { "oak-wood": 5, glass: 5, gold: 500 }, capacity: 10, fish: [] }),
      "GET /api/v1/me/bonfire": () => Response.json({ built: false, cost: { "oak-wood": 25, gold: 25 } }),
      "GET /api/v1/me/smelters": () => Response.json({ smelters: [], nextCost: { stone: 50, gold: 50 } }),
      "GET /api/v1/me/creameries": () => Response.json({ creameries: [], nextCost: { "oak-wood": 50, stone: 50, gold: 50 } }),
      "GET /api/v1/me/dogs": () => Response.json(built ? kennel([null]) : kennel([])),
      "GET /api/v1/me/inventory": () => Response.json({ items: [{ itemId: "oak-wood", quantity: 60 }, { itemId: "stone", quantity: 50 }, { itemId: "gold", quantity: 70 }] }),
      "POST /api/v1/me/dogs/kennels": () => {
        built = true;
        return Response.json({ ...kennel([null]), items: [{ itemId: "oak-wood", quantity: 10 }, { itemId: "gold", quantity: 20 }] }, { status: 201 });
      },
    });
    const toast = vi.fn();
    render(<CarpenterScreen onOffline={() => {}} onToast={toast} random={() => 0} />);
    const card = (await screen.findByRole("heading", { name: "Build Kennel 1" })).closest("section")!;
    expect(card).toHaveTextContent(DOGS_SAY.walterShop);
    expect(card).toHaveTextContent("4 dogs and a feeding trough");
    expect(within(card).getAllByRole("listitem").map((li) => li.textContent)).toEqual(["50 Oak WoodYou have 60", "50 StoneYou have 50", "50 PeachiesYou have 70"]);
    await userEvent.click(within(card).getByRole("button", { name: "Build Kennel 1" }));
    expect(screen.getByRole("dialog")).toHaveTextContent("Build Kennel 1 for 50 Oak Wood, 50 Stone and 50 Peachies?");
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Build" }));
    await waitFor(() => expect(screen.getByTestId("merchant-says")).toHaveTextContent(DOGS_SAY.walterBuilt));
    expect(toast).toHaveBeenCalledWith({ icon: "/icons/menu-kennels.png", text: "Kennel 1 built" });
    expect(await screen.findByRole("heading", { name: "Build Kennel 2" })).toBeInTheDocument();
  });
});

describe("DOG-2: Daisy sells Cavaliers", () => {
  it("her line, the two coats, Buy, then her bought line with the name", async () => {
    let body = "";
    server({
      "GET /api/v1/me/dogs": () => Response.json(kennel([...three, null])),
      "GET /api/v1/me/inventory": () => Response.json({ items: [{ itemId: "gold", quantity: 650 }] }),
      "POST /api/v1/me/dogs": (init) => {
        body = String(init!.body);
        return Response.json({ ...kennel([...three, dog({ name: "Duchess", coat: "black-tan" })]), items: [{ itemId: "gold", quantity: 450 }], dog: { ...dog({ name: "Duchess", coat: "black-tan" }), bed: 4, kennel: 1 } }, { status: 201 });
      },
    });
    const toast = vi.fn();
    const items = vi.fn();
    render(<DogShop onOffline={() => {}} onToast={toast} onItems={items} />);
    expect(await screen.findByText(DOGS_SAY.daisyShop)).toBeInTheDocument();
    const coats = within(screen.getByRole("radiogroup", { name: "Coat" })).getAllByRole("radio");
    expect(coats.map((c) => c.textContent)).toEqual(["Blenheim", "Black and tan"]);
    expect(coats[0]).toHaveAttribute("aria-checked", "true");
    await userEvent.click(coats[1]!);
    expect(coats[1]).toHaveAttribute("aria-checked", "true");
    await userEvent.click(screen.getByRole("button", { name: "Buy a Cavalier" }));
    await userEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Buy" }));
    await waitFor(() => expect(screen.getByTestId("dog-says")).toHaveTextContent("Oh, Duchess already knows you’re their favorite—happy birthday, little one!"));
    expect(body).toBe(JSON.stringify({ coat: "black-tan" }));
    expect(items).toHaveBeenCalledWith([{ itemId: "gold", quantity: 450 }]);
    expect(toast).toHaveBeenCalledWith({ icon: "/icons/animal-cavalier-black-tan.png", text: "Duchess moved into Kennel 1" });
    expect(screen.getByRole("button", { name: "Buy a Cavalier" })).toBeDisabled(); // the kennel is full now
  });

  it("no open spot or not enough Peachies: greyed with why; a refusal shows the server's words", async () => {
    server({ "GET /api/v1/me/dogs": () => Response.json(kennel([...three, dog()])), "GET /api/v1/me/inventory": () => Response.json({ items: [{ itemId: "gold", quantity: 900 }] }) });
    const a = render(<DogShop onOffline={() => {}} />);
    expect(await screen.findByTestId("dog-says")).toHaveTextContent(DOGS_SAY.noBed);
    a.unmount();
    server({ "GET /api/v1/me/dogs": () => Response.json(kennel([null])), "GET /api/v1/me/inventory": () => Response.json({ items: [] }) });
    const b = render(<DogShop onOffline={() => {}} />);
    expect(await screen.findByTestId("dog-says")).toHaveTextContent("You need 200 Peachies");
    b.unmount();
    server({
      "GET /api/v1/me/dogs": () => Response.json(kennel([null])),
      "GET /api/v1/me/inventory": () => Response.json({ items: [{ itemId: "gold", quantity: 900 }] }),
      "POST /api/v1/me/dogs": () => Response.json({ error: { code: "no_bed", message: DOGS_SAY.noBed } }, { status: 409 }),
    });
    render(<DogShop onOffline={() => {}} />);
    await userEvent.click(await screen.findByRole("button", { name: "Buy a Cavalier" }));
    await userEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Buy" }));
    await waitFor(() => expect(screen.getByTestId("dog-says")).toHaveTextContent(DOGS_SAY.noBed));
  });

  it("a failure goes offline", async () => {
    server({ "GET /api/v1/me/dogs": () => new Response("", { status: 500 }), "GET /api/v1/me/inventory": () => Response.json({ items: [] }) });
    const off = vi.fn();
    render(<DogShop onOffline={off} />);
    await waitFor(() => expect(off).toHaveBeenCalled());
  });
});

describe("DOG-6, SHELL-14: Kennels", () => {
  it("the Kennels tile has the kennel picture and opens the page", async () => {
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: q.includes("reduce"), media: q, addEventListener() {}, removeEventListener() {} }));
    server({
      "GET /api/v1/me": () => Response.json({ signedIn: true }),
      "GET /api/v1/me/character": () => Response.json({ character: { userName: "Wren", iconId: "fox", stats: STATS, date: { dayCount: 0, year: 1, month: "sprong", day: 1 } } }),
      "GET /api/v1/me/farm": () => Response.json({ farm: { name: "Wren Farm", iconId: "cottage" } }),
      "GET /api/v1/health": () => Response.json({ ok: true, db: true }),
      "GET /api/v1/me/dogs": () => Response.json(kennel([dog({ coat: "black-tan" }), dog({ id: "d2", wentToday: true }), null])),
    });
    render(<App />);
    await screen.findByRole("heading", { name: "Todos" });
    await waitFor(() => expect(fetch).toHaveBeenCalledWith("/api/v1/me/dogs", expect.anything()));
    await userEvent.click(screen.getByRole("button", { name: "Open The Crossroads" }));
    const tile = within(screen.getByRole("dialog", { name: "The Crossroads" })).getByRole("button", { name: "Kennels" });
    expect(tile.querySelector("img")?.getAttribute("src")).toBe("/icons/menu-kennels.png");
    await userEvent.click(tile);
    expect(within(screen.getByRole("banner")).getByRole("heading", { name: "Kennels" })).toBeInTheDocument();
    expect(await screen.findByRole("list", { name: "Dogs in Kennel 1" })).toBeInTheDocument();
  });

  function page(beds: (Dog | null)[], answers: Answers = {}, energy = 90, items: InventoryItem[] | null = null) {
    server({ "GET /api/v1/me/dogs": () => Response.json(kennel(beds)), ...answers });
    const props = { stats: { ...STATS, energy: { current: energy, max: 100 } }, onStats: vi.fn(), onItems: vi.fn(), onOffline: vi.fn(), onToast: vi.fn(), random: () => 0, items };
    render(<DogsScreen {...props} />);
    return props;
  }

  it("DOG-6 DOGUI-1 DOGUI-4 DOGUI-6 DOGUI-7 DOGUI-8: a card for each kennel, with its dogs, open spots and one trough", async () => {
    page([dog(), dog({ id: "d2", name: "Pip", coat: "black-tan", wentToday: true }), dog({ id: "d3", name: "Teddy" }), dog({ id: "d4", name: "Poppy" }), dog({ id: "d5", name: "Mabel" })]);
    const first = await screen.findByRole("region", { name: "Kennel 1" });
    const second = screen.getByRole("region", { name: "Kennel 2" });
    const pictures = within(second).getAllByRole("listitem").map((b) => b.querySelector("img")?.getAttribute("src"));
    expect(pictures).toEqual(["/icons/dogbed-dog.png", ...Array(3).fill("/icons/dogbed-empty.png")]);
    expect(within(first).getByRole("button", { name: "Biscuit, fed, ready for an adventure" })).toBeInTheDocument();
    expect(within(first).getByRole("button", { name: "Pip, back from today's adventure" })).toBeInTheDocument();
    expect(within(second).getAllByText("Open spot")).toHaveLength(3);
    for (const k of [first, second]) expect(within(k).getAllByText("Feeding trough")).toHaveLength(1);
  });

  it("send one: the user's found line with the name and the item, a toast, the stats", async () => {
    const props = page([dog()], {
      "POST /api/v1/me/dogs/adventures": () =>
        Response.json({ ...kennel([dog({ wentToday: true })]), stats: { ...STATS, energy: { current: 85, max: 100 } }, items: [{ itemId: "stone", quantity: 1 }], adventures: [{ dogId: "d1", found: { itemId: "stone", quantity: 1 } }] }),
    });
    await userEvent.click(await screen.findByRole("button", { name: /^Biscuit/ }));
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Go on an adventure (6 energy)" }));
    await waitFor(() => expect(screen.getByTestId("adventure-lines")).toHaveTextContent("Biscuit trots home proudly with Stone!"));
    expect(props.onToast).toHaveBeenCalledWith({ icon: "/icons/item-stone.png", text: "+1 Stone" });
    expect(props.onStats).toHaveBeenCalledWith({ ...STATS, energy: { current: 85, max: 100 } });
    expect(props.onItems).toHaveBeenCalledWith([{ itemId: "stone", quantity: 1 }]);
    expect(fetch).toHaveBeenCalledWith("/api/v1/me/dogs/adventures", expect.objectContaining({ body: JSON.stringify({ dogId: "d1" }) }));
  });

  it("DOGUI-2 DOGUI-3 DOGUI-4 DOGUI-5, FARMUI-5: Send all goes on one tap, then reports every dog", async () => {
    const props = page([dog(), dog({ id: "d2", name: "Pip" }), dog({ id: "d3", name: "Mabel" })], {
      "POST /api/v1/me/dogs/adventures": () =>
        Response.json({
          ...kennel([dog({ wentToday: true }), dog({ id: "d2", name: "Pip", wentToday: true }), dog({ id: "d3", name: "Mabel", wentToday: true })]),
          stats: STATS,
          items: [],
          adventures: [
            { dogId: "d1", found: { itemId: "trout", quantity: 1 } },
            { dogId: "d2", found: null },
            { dogId: "d3", found: { itemId: "oak-wood", quantity: 1 } },
          ],
        }),
    });
    await userEvent.click(await screen.findByRole("button", { name: /Send all/ }));
    await waitFor(() =>
      expect(within(screen.getByTestId("adventure-lines")).getAllByRole("listitem").map((l) => l.textContent)).toEqual([
        "Biscuit trots home proudly with Trout!",
        "Pip found no treasure, but brought back plenty of tail wags.",
        "Mabel trots home proudly with Oak Wood!",
      ]),
    );
    expect(props.onToast).toHaveBeenCalledWith({ icon: "/icons/item-trout.png", text: "2 finds" });
    expect(screen.getByRole("button", { name: /Everyone's been out today/ })).toBeDisabled();
  });

  it("DS-20: tired: Send all says what's missing and opens the pop-up", async () => {
    page([dog()], {}, 5);
    await asksForEnergy(await screen.findByRole("button", { name: /Send all · Need 1 more energy/ }), 6);
  });

  it("a dog that already went says so; refused sends show the message and re-read", async () => {
    page([dog({ wentToday: true }), dog({ id: "d2", name: "Pip" })], {
      "POST /api/v1/me/dogs/adventures": () => Response.json({ error: { code: "already_went", message: "Pip has already had today’s adventure." } }, { status: 409 }),
    });
    await userEvent.click(await screen.findByRole("button", { name: /^Biscuit/ }));
    expect(within(screen.getByRole("dialog")).getByRole("button", { name: fill(DOGS_SAY.alreadyWent, "Biscuit") })).toBeDisabled();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await userEvent.click(screen.getByRole("button", { name: /Send all/ }));
    await waitFor(() => expect(screen.getByTestId("adventure-lines")).toHaveTextContent("Pip has already had today’s adventure."));
  });

  it("rename from the dog's sheet; a bad name is refused", async () => {
    page([dog()], {
      "POST /api/v1/me/dogs/names": (init) =>
        JSON.parse(String(init!.body)).name === "Lady Grey"
          ? Response.json(kennel([dog({ name: "Lady Grey" })]))
          : Response.json({ error: { code: "invalid_name", message: "That name isn't allowed." } }, { status: 400 }),
    });
    await userEvent.click(await screen.findByRole("button", { name: /^Biscuit/ }));
    const sheet = screen.getByRole("dialog");
    const box = within(sheet).getByLabelText("Name");
    await userEvent.clear(box);
    await userEvent.type(box, "Lady Grey");
    await userEvent.click(within(sheet).getByRole("button", { name: "Save name" }));
    expect(await within(sheet).findByRole("heading", { name: "Lady Grey" })).toBeInTheDocument();
    await userEvent.clear(box);
    await userEvent.type(box, "Rudy");
    await userEvent.click(within(sheet).getByRole("button", { name: "Save name" }));
    expect(await within(sheet).findByText("That name isn't allowed.")).toBeInTheDocument();
  });

  const BAG: InventoryItem[] = [{ itemId: "milk-pail", quantity: 1 }, { itemId: "feed", quantity: 2 }];
  const filledAnswer = (beds: (Dog | null)[]) => Response.json({ ...kennel(beds), stats: { ...STATS, energy: { current: 89, max: 100 } }, items: BAG });

  const five = (over: Partial<Dog> = {}) => ["Biscuit", "Pip", "Mabel", "Teddy", "Poppy"].map((name, i) => dog({ id: `d${i + 1}`, name, ...over }));

  it("DOGUI-9, DOG-9: each dog says whether it was fed; one Fill does the whole kennel", async () => {
    const dogs = [dog(), dog({ id: "d2", name: "Pip", fed: false })];
    const props = page(dogs, { "POST /api/v1/me/dogs/troughs": () => filledAnswer(dogs.map((d) => ({ ...d, trough: 1 }))) }, 90, BAG);
    const spots = within(await screen.findByRole("list", { name: "Dogs in Kennel 1" })).getAllByRole("listitem");
    expect(spots[0]).toHaveTextContent("Fed · ready for an adventure");
    expect(spots[1]).toHaveTextContent("Not fed last night");
    expect(within(spots[2]!).queryByRole("button")).not.toBeInTheDocument();
    const fillOne = screen.getByRole("button", { name: "Fill Kennel 1's trough" });
    await waitFor(() => expect(fillOne).toBeEnabled());
    await userEvent.click(fillOne);
    expect(await screen.findByRole("button", { name: "Kennel 1's trough is full" })).toBeDisabled();
    expect(screen.getByText("Full: the dogs eat tonight")).toBeInTheDocument();
    expect(fetch).toHaveBeenCalledWith("/api/v1/me/dogs/troughs", expect.objectContaining({ body: JSON.stringify({ kennel: 1 }) }));
    expect(props.onStats).toHaveBeenCalled();
    expect(props.onItems).toHaveBeenCalledWith(BAG);
    expect(screen.getByText(/feeds every dog in that kennel. A fed dog finds something at your Ranching chance. An unfed one never does./)).toBeInTheDocument();
  });

  it("DOGUI-9, DOGUI-10, DOG-9: a kennel with no dogs can't be filled, and Fill all leaves it out", async () => {
    page([dog(), null, null, null, null], {}, 90, BAG);
    const all = await screen.findByRole("button", { name: "Fill all troughs · 1 trough · 1 Feed · 1 energy" });
    await waitFor(() => expect(all).toBeEnabled());
    expect(screen.getByRole("button", { name: "Fill Kennel 2's trough" })).toBeDisabled();
    expect(within(screen.getByRole("region", { name: "Kennel 2" })).getByText("No dogs live here yet")).toBeInTheDocument();
  });

  it("DOGUI-10, FARMUI-5: Fill all, on one tap, fills as many kennels as the Feed covers", async () => {
    const sent: number[] = [];
    const nine = [...five(), ...five().map((d) => ({ ...d, id: `e${d.id}` }))].slice(0, 9);
    page(nine, {
      "POST /api/v1/me/dogs/troughs": (init) => {
        sent.push(JSON.parse(String(init!.body)).kennel);
        return filledAnswer(nine.map((d, i) => ({ ...d, trough: sent.includes(Math.floor(i / 4) + 1) ? 1 : 0 })));
      },
    }, 90, BAG);
    const all = await screen.findByRole("button", { name: "Fill all troughs · 2 of 3 troughs · 2 Feed · 2 energy" });
    await waitFor(() => expect(all).toBeEnabled());
    await userEvent.click(all);
    await waitFor(() => expect(screen.getByTestId("adventure-lines")).toHaveTextContent("2 troughs filled."));
    expect(sent).toEqual([1, 2]);
  });

  it("DOGUI-10: says why it can't fill; a refusal shows the server's words", async () => {
    page([dog({ trough: 1 })], {}, 90, BAG);
    expect(await screen.findByRole("button", { name: "Fill all troughs · Already full" })).toBeDisabled();
    cleanup();
    page([dog()], {}, 90, []);
    expect(await screen.findByRole("button", { name: "Fill all troughs · Need 1 more Feed" })).toBeDisabled();
    cleanup();
    page([dog()], {}, 0, BAG);
    await asksForEnergy(await screen.findByRole("button", { name: "Fill all troughs · Need 1 more energy" }), 1);
    await asksForEnergy(screen.getByRole("button", { name: "Fill Kennel 1's trough" }), 1);
    cleanup();
    page([], {}, 90, BAG);
    expect(await screen.findByRole("button", { name: "Fill all troughs · No dogs yet" })).toBeDisabled();
    cleanup();
    page([dog()], { "POST /api/v1/me/dogs/troughs": () => Response.json({ error: { code: "already_full", message: "The trough is already full." } }, { status: 409 }) }, 90, BAG);
    const one = await screen.findByRole("button", { name: "Fill Kennel 1's trough" });
    await waitFor(() => expect(one).toBeEnabled());
    await userEvent.click(one);
    await waitFor(() => expect(screen.getByTestId("adventure-lines")).toHaveTextContent("The trough is already full."));
  });

  it("DOGUI-3, DOGUI-9: a dog that wasn't fed is counted in Send all, and its card says so", async () => {
    page([dog(), dog({ id: "d2", name: "Pip", fed: false })], {}, 90, BAG);
    expect(await screen.findByRole("button", { name: "Send all · 2 dogs · 12 energy" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Pip, not fed last night" })).toBeInTheDocument();
  });

  it("failures go offline", async () => {
    server({ "GET /api/v1/me/dogs": () => new Response("", { status: 500 }) });
    const off = vi.fn();
    render(<DogsScreen stats={STATS} onStats={() => {}} onOffline={off} />);
    await waitFor(() => expect(off).toHaveBeenCalled());
  });
});

describe("DOG-7: buying a Cavalier asks first", () => {
  it("names the coat and price; Not now buys nothing", async () => {
    const posts: string[] = [];
    server({
      "GET /api/v1/me/dogs": () => Response.json(kennel([null])),
      "GET /api/v1/me/inventory": () => Response.json({ items: [{ itemId: "gold", quantity: 250 }] }),
      "POST /api/v1/me/dogs": () => {
        posts.push("dog");
        return Response.json({ error: { code: "no_bed", message: "x" } }, { status: 409 });
      },
    });
    render(<DogShop onOffline={() => {}} />);
    await userEvent.click(await screen.findByRole("button", { name: "Buy a Cavalier" }));
    const sheet = await screen.findByRole("dialog");
    expect(sheet).toHaveTextContent("Buy a Blenheim Cavalier for 200 Peachies?");
    await userEvent.click(within(sheet).getByRole("button", { name: "Not now" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(posts).toEqual([]);
  });
});
