import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import App from "../src/App";
import MerchantScreen from "../src/components/MerchantScreen";
import { GILL_NETTER } from "../src/merchants";

const GREETINGS = GILL_NETTER.greetings;
const CATCHPHRASE = GILL_NETTER.catchphrase;
const NO_FISH = GILL_NETTER.empty;
import { TOWN_BIOS } from "../src/menus";
import { ALL_ICONS } from "../src/icons";
import { openPlace, townTiles } from "./helpers/nav";

// Covers docs/design/town.md (browser side). AC-3 to AC-6
// are in backend/tests.

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));

const PRICES = [
  { itemId: "trout", price: 10 },
  { itemId: "bloom-bass", price: 20 },
  { itemId: "sunburn-trout", price: 20 },
  { itemId: "pumpkin-perch", price: 20 },
  { itemId: "frostbite-flounder", price: 20 },
];

type Server = { items: { itemId: string; quantity: number }[]; sales: unknown[]; refuse?: boolean; failSale?: boolean };

function fakeServer(items: Server["items"]): Server {
  const s: Server = { items, sales: [] };
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      if (url === "/api/v1/me") return Response.json({ signedIn: true });
      if (url === "/api/v1/me/character") return Response.json({ character: { userName: "SunnyPeach42", iconId: "fox" } });
      if (url === "/api/v1/me/farm") return Response.json({ farm: { name: "Bramble Farm", iconId: "cottage" } });
      if (url === "/api/v1/health") return Response.json({ ok: true, db: true });
      if (url === "/api/v1/me/inventory") return Response.json({ items: s.items });
      if (url === "/api/v1/me/gill") return Response.json({ prices: PRICES });
      if (url === "/api/v1/me/gill/sales" && init?.method === "POST") {
        const sale = JSON.parse(String(init.body)) as { itemId: string; quantity: number };
        s.sales.push(sale);
        if (s.failSale) return new Response("", { status: 500 });
        if (s.refuse) {
          s.items = s.items.filter((i) => i.itemId !== sale.itemId);
          return Response.json({ error: { code: "not_enough", message: "x" } }, { status: 409 });
        }
        const price = PRICES.find((p) => p.itemId === sale.itemId)!.price;
        s.items = s.items
          .map((i) => (i.itemId === sale.itemId ? { ...i, quantity: i.quantity - sale.quantity } : i))
          .filter((i) => i.quantity > 0);
        const gold = s.items.find((i) => i.itemId === "gold");
        if (gold) gold.quantity += price * sale.quantity;
        else s.items.unshift({ itemId: "gold", quantity: price * sale.quantity });
        return Response.json({ ...sale, goldEarned: price * sale.quantity, items: s.items });
      }
      throw new Error(`unexpected ${url}`);
    }),
  );
  return s;
}

const bar = () => screen.getByRole("banner");

async function atGill() {
  render(<App />);
  await screen.findByRole("heading", { name: "Todos" });
  await openPlace(/Off the Hook/);
  await screen.findByRole("heading", { name: "Off the Hook" });
}

describe("TOWN-1: Gill in Town", () => {
  it("the first Town tile with his storefront; his page has no Back", async () => {
    fakeServer([]);
    render(<App />);
    await screen.findByRole("heading", { name: "Todos" });
    const row = (await townTiles())[0]!; // Rocky is second (docs/design/town.md)
    expect(row).toHaveAccessibleName("Off the Hook, Fishmonger");
    expect(row.querySelector("img")?.getAttribute("src")).toBe("/icons/shop-gill.png");
    await userEvent.click(row);
    expect(within(bar()).getByRole("heading", { name: "Off the Hook" })).toBeInTheDocument();
    expect(TOWN_BIOS.gill).toContain("bigger than the town hall");
    expect(within(bar()).queryByRole("button", { name: /^Back/ })).not.toBeInTheDocument(); // SHELL-6
  });
});

describe("TOWN-6: the greeting", () => {
  it.each([
    [0, 0],
    [0.3, 1],
    [0.6, 2],
    [0.99, 3],
  ])("random %s gives line %s", async (r, line) => {
    fakeServer([]);
    render(<MerchantScreen merchant={GILL_NETTER} onOffline={() => {}} random={() => r} />);
    expect(screen.getByTestId("merchant-says")).toHaveTextContent(GREETINGS[line]!);
    await screen.findByText("Nothing for sale this season.");
  });
});

const toSell = async () => {
  await userEvent.click(await screen.findByRole("button", { name: "Sell to Gill" }));
  await screen.findByRole("heading", { name: "Sell to Gill" });
};
const gold = () => within(screen.getByRole("contentinfo")).getByTestId("hud-gold");

describe("TOWNUI-3, BAG-11: Sell opens the Bag with only what they buy", () => {
  it("a page of its own: their fish, their chip locked on, and Back to the shop", async () => {
    fakeServer([
      { itemId: "gold", quantity: 10 },
      { itemId: "fishing-pole", quantity: 1 },
      { itemId: "trout", quantity: 3 },
      { itemId: "bloom-bass", quantity: 2 },
      { itemId: "stone", quantity: 2 },
    ]);
    await atGill();
    expect(screen.getAllByRole("tab").map((t) => t.textContent)).toEqual(["Buy", "Talk"]);
    await toSell();
    const list = await screen.findByRole("list", { name: "Your fish" });
    expect(within(list).getAllByRole("button").map((b) => b.getAttribute("aria-label"))).toEqual(["Trout, 3, Common", "Bloom Bass, 2, Rare"]);
    const chips = within(screen.getByRole("group", { name: "Categories" }));
    expect(chips.getByText("Gill buys")).toBeInTheDocument();
    expect(chips.queryAllByRole("button")).toEqual([]);
    expect(screen.queryByRole("group", { name: "Who buys it" })).not.toBeInTheDocument();
    await userEvent.click(within(bar()).getByRole("button", { name: "Back to Off the Hook" }));
    expect(await screen.findByRole("heading", { name: "Off the Hook" })).toBeInTheDocument();
  });

  it("no fish: Come back when you've hooked something!", async () => {
    fakeServer([{ itemId: "gold", quantity: 10 }]);
    await atGill();
    await toSell();
    expect(await screen.findByText(NO_FISH)).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Your fish" })).not.toBeInTheDocument();
  });
});

describe("BAG-10, TOWN-6: a sale", () => {
  it("one, then all: his face and catchphrase in the toast, the footer's Peachies, and the card stays until the last", async () => {
    const server = fakeServer([
      { itemId: "gold", quantity: 10 },
      { itemId: "trout", quantity: 3 },
    ]);
    await atGill();
    await toSell();
    await userEvent.click(await screen.findByRole("button", { name: "Trout, 3, Common" }));
    await userEvent.click(screen.getByRole("button", { name: "Sell 1 for 10 Peachies" }));
    await waitFor(() => expect(gold()).toHaveAccessibleName("20 gold"));
    expect(screen.getByTestId("toast")).toHaveTextContent(`+10 Peachies${CATCHPHRASE}`);
    expect(screen.getByTestId("toast").querySelector("img")).toHaveAttribute("src", "/icons/person-gill.png");
    const card = within(screen.getByRole("dialog", { name: "Trout ×2" }));
    await userEvent.click(card.getByRole("button", { name: "All" }));
    await userEvent.click(card.getByRole("button", { name: "Sell 2 for 20 Peachies" }));
    expect(await screen.findByText(NO_FISH)).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(gold()).toHaveAccessibleName("40 gold");
    expect(server.sales).toEqual([
      { itemId: "trout", quantity: 1 },
      { itemId: "trout", quantity: 2 },
    ]);
  });

  it("not enough (sold elsewhere): the Bag refreshes from the server", async () => {
    const server = fakeServer([{ itemId: "trout", quantity: 3 }]);
    await atGill();
    server.refuse = true;
    await toSell();
    await userEvent.click(await screen.findByRole("button", { name: "Trout, 3, Common" }));
    await userEvent.click(screen.getByRole("button", { name: "Sell 1 for 10 Peachies" }));
    expect(await screen.findByText(NO_FISH)).toBeInTheDocument();
  });

  it("a failed sale, or a shop failing to load, shows the offline screen", async () => {
    const server = fakeServer([{ itemId: "trout", quantity: 3 }]);
    await atGill();
    server.failSale = true;
    await toSell();
    await userEvent.click(await screen.findByRole("button", { name: "Trout, 3, Common" }));
    await userEvent.click(screen.getByRole("button", { name: "Sell 1 for 10 Peachies" }));
    expect(await screen.findByText("Can't reach the farm")).toBeInTheDocument();
    const offline = vi.fn();
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 500 })));
    render(<MerchantScreen merchant={GILL_NETTER} onOffline={offline} />);
    await waitFor(() => expect(offline).toHaveBeenCalled());
  });
});

describe("DS-4: Gill's portrait", () => {
  it("is listed with the other pixel icons", () => {
    expect(ALL_ICONS).toContain("person-gill");
  });
});
