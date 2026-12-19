import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import App from "../src/App";
import MerchantScreen from "../src/components/MerchantScreen";
import { GILL_MCREEL } from "../src/merchants";

const GREETINGS = GILL_MCREEL.greetings;
const CATCHPHRASE = GILL_MCREEL.catchphrase;
const NO_FISH = GILL_MCREEL.empty;
import { GILL } from "../src/menus";
import { ALL_ICONS } from "../src/icons";

// Covers docs/specs/023-gill-mcreel.md, AC-1, AC-2 and AC-7 to AC-9 (browser side). AC-3 to AC-6
// are in backend/tests.

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));

const PRICES = [
  { itemId: "trout", price: 5 },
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
  await screen.findByRole("heading", { name: "Crossroads" });
  await userEvent.click(screen.getByRole("button", { name: /Go to Peachyville/ }));
  await userEvent.click(await screen.findByRole("button", { name: /Gill McReel/ }));
  await screen.findByRole("heading", { name: "Gill McReel" });
}

describe("AC-1: Gill in Peachyville", () => {
  it("a row with his portrait; his page has the bar, the bio pop-up and the back row", async () => {
    fakeServer([]);
    render(<App />);
    await screen.findByRole("heading", { name: "Crossroads" });
    await userEvent.click(screen.getByRole("button", { name: /Go to Peachyville/ }));
    const row = within(await screen.findByRole("list", { name: "People" })).getAllByRole("button")[0]!; // Rocky is second (spec 026)
    expect(row).toHaveTextContent("Gill McReel");
    expect(row).toHaveTextContent("Buys anything with fins");
    expect(row.querySelector("img")?.getAttribute("src")).toBe("/icons/person-gill.png");
    await userEvent.click(row);
    expect(within(bar()).getByRole("heading", { name: "Gill McReel" })).toBeInTheDocument();
    await userEvent.click(within(bar()).getByRole("button", { name: "About Gill McReel" }));
    expect(screen.getByRole("dialog", { name: "Gill McReel" })).toHaveTextContent(GILL.info);
    expect(GILL.info).toContain("bigger than the town hall");
    await userEvent.click(screen.getByRole("button", { name: "Got it" }));
    const main = screen.getByRole("main");
    expect(within(bar()).getAllByRole("button")[0]).toBe(within(bar()).getByRole("button", { name: "Back to Peachyville" }));
    await userEvent.click(within(bar()).getByRole("button", { name: "Back to Peachyville" }));
    expect(await screen.findByRole("list", { name: "People" })).toBeInTheDocument();
  });
});

describe("AC-2: the greeting", () => {
  it.each([
    [0, 0],
    [0.3, 1],
    [0.6, 2],
    [0.99, 3],
  ])("random %s gives line %s", async (r, line) => {
    fakeServer([]);
    render(<MerchantScreen merchant={GILL_MCREEL} onOffline={() => {}} random={() => r} />);
    expect(screen.getByTestId("merchant-says")).toHaveTextContent(GREETINGS[line]!);
    await screen.findByText(NO_FISH);
  });
});

describe("AC-7: only the fish you carry", () => {
  it("rows with price, count and both buttons; Gold shown; other items not listed", async () => {
    fakeServer([
      { itemId: "gold", quantity: 10 },
      { itemId: "fishing-pole", quantity: 1 },
      { itemId: "trout", quantity: 3 },
      { itemId: "bloom-bass", quantity: 2 },
    ]);
    await atGill();
    const list = await screen.findByRole("list", { name: "Your fish" });
    const rows = within(list).getAllByRole("listitem");
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent("Trout ×3");
    expect(rows[0]).toHaveTextContent("5 Gold each");
    // Spec 033 rule 3: − / + with one total button, and an All shortcut.
    expect(within(rows[0]!).getByRole("button", { name: "Sell 1 for 5 Gold" })).toBeInTheDocument();
    expect(within(rows[0]!).getByRole("button", { name: "All Trout" })).toBeInTheDocument();
    expect(rows[1]).toHaveTextContent("Bloom Bass ×2");
    expect(within(rows[1]!).getByRole("button", { name: "Sell 1 for 20 Gold" })).toBeInTheDocument();
    expect(within(screen.getByRole("contentinfo")).getByTestId("hud-gold")).toHaveAccessibleName("10 gold");
    expect(screen.queryByText(/Fishing pole/)).not.toBeInTheDocument();
    for (const b of within(list).getAllByRole("button")) expect(b.className).toContain("min-h-11");
  });

  it("no fish: Come back when you've hooked something!", async () => {
    fakeServer([{ itemId: "gold", quantity: 10 }]);
    await atGill();
    expect(await screen.findByText(NO_FISH)).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Your fish" })).not.toBeInTheDocument();
  });
});

describe("AC-8: after a sale", () => {
  it("Sell 1 then Sell all: the catchphrase, Gold and rows update, sold-out fish disappear", async () => {
    const server = fakeServer([
      { itemId: "gold", quantity: 10 },
      { itemId: "trout", quantity: 3 },
    ]);
    await atGill();
    const gold = () => within(screen.getByRole("contentinfo")).getByTestId("hud-gold");
    await userEvent.click(await screen.findByRole("button", { name: "Sell 1 for 5 Gold" }));
    await waitFor(() => expect(gold()).toHaveAccessibleName("15 gold"));
    expect(screen.getByTestId("merchant-says")).toHaveTextContent(CATCHPHRASE);
    expect(within(screen.getByRole("list", { name: "Your fish" })).getByRole("listitem")).toHaveTextContent("Trout ×2");
    await userEvent.click(screen.getByRole("button", { name: "All Trout" }));
    await userEvent.click(screen.getByRole("button", { name: "Sell 2 for 10 Gold" }));
    expect(await screen.findByText(NO_FISH)).toBeInTheDocument();
    expect(gold()).toHaveAccessibleName("25 gold");
    expect(server.sales).toEqual([
      { itemId: "trout", quantity: 1 },
      { itemId: "trout", quantity: 2 },
    ]);
  });

  it("not enough (sold elsewhere): the rows refresh from the server", async () => {
    const server = fakeServer([{ itemId: "trout", quantity: 3 }]);
    await atGill();
    server.refuse = true;
    await userEvent.click(await screen.findByRole("button", { name: "Sell 1 for 5 Gold" }));
    expect(await screen.findByText(NO_FISH)).toBeInTheDocument();
  });

  it("a failed sale, or failing to load, shows the offline screen", async () => {
    const server = fakeServer([{ itemId: "trout", quantity: 3 }]);
    await atGill();
    server.failSale = true;
    await userEvent.click(await screen.findByRole("button", { name: "Sell 1 for 5 Gold" }));
    expect(await screen.findByText("Can't reach the farm")).toBeInTheDocument();
    const offline = vi.fn();
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 500 })));
    render(<MerchantScreen merchant={GILL_MCREEL} onOffline={offline} />);
    await waitFor(() => expect(offline).toHaveBeenCalled());
  });
});

describe("AC-9: Gill's portrait", () => {
  it("is listed with the other pixel icons", () => {
    expect(ALL_ICONS).toContain("person-gill");
  });
});
