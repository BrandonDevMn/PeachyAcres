import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import App from "../src/App";
import { townTiles, openTab } from "./helpers/nav";
import BagScreen from "../src/components/BagScreen";
import MerchantScreen from "../src/components/MerchantScreen";
import { ALL_ICONS } from "../src/icons";
import { TOWN_BIOS } from "../src/menus";
import { ROCKY_RHODES } from "../src/merchants";

// Covers docs/design/town.md (browser side). AC-3 and AC-4 are
// in backend/tests/routes/rocky-mcpebble.test.ts; AC-5 in player-isolation.test.ts.

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));

const PRICES = [
  { itemId: "stone", price: 2 },
  { itemId: "bloomstone", price: 50 },
  { itemId: "sunburst-ruby", price: 50 },
  { itemId: "amberleaf", price: 50 },
  { itemId: "frost-sapphire", price: 50 },
  { itemId: "uncut-frost-sapphire", price: 50 },
];

function fakeServer(items: { itemId: string; quantity: number }[]) {
  let backpack = items;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      if (url === "/api/v1/me") return Response.json({ signedIn: true });
      if (url === "/api/v1/me/character") return Response.json({ character: { userName: "SunnyPeach42", iconId: "fox" } });
      if (url === "/api/v1/me/farm") return Response.json({ farm: { name: "Bramble Farm", iconId: "cottage" } });
      if (url === "/api/v1/health") return Response.json({ ok: true, db: true });
      if (url === "/api/v1/me/inventory") return Response.json({ items: backpack });
      if (url === "/api/v1/me/rocky") return Response.json({ prices: PRICES });
      if (url === "/api/v1/me/rocky/sales" && init?.method === "POST") {
        const sale = JSON.parse(String(init.body)) as { itemId: string; quantity: number };
        const price = PRICES.find((p) => p.itemId === sale.itemId)!.price;
        backpack = backpack.map((i) => (i.itemId === sale.itemId ? { ...i, quantity: i.quantity - sale.quantity } : i)).filter((i) => i.quantity > 0);
        backpack = backpack.map((i) => (i.itemId === "gold" ? { ...i, quantity: i.quantity + price * sale.quantity } : i));
        return Response.json({ ...sale, goldEarned: price * sale.quantity, items: backpack });
      }
      throw new Error(`unexpected ${url}`);
    }),
  );
}

const bar = () => screen.getByRole("banner");

describe("TOWN-1: Rocky in Town", () => {
  it("second after Gill; his page and greeting, no Back", async () => {
    fakeServer([{ itemId: "gold", quantity: 10 }]);
    render(<App />);
    await screen.findByRole("heading", { name: "Todos" });
    const rows = await townTiles();
    expect(rows.map((r) => r.getAttribute("aria-label"))).toEqual(["Off the Hook, Fishmonger", "Rock Bottom, Rocks & jewels", "Seed You Later, Seeds & crops", "Bone to Pick, Monster hunter", "All Together Now, Community center", "Nailed It, Carpenter", "Brewitched, Wizard's Workshop", "The Moo-tique, Farm animals", "Seams Right, Clothier", "The Lucky Peach, Casino", "Join the Club, Guild hall", "Shelf Help, Library", "News Board, Jobs & updates"]); // Lola: docs/design/casino.md; Petunia: docs/design/town.md; Timber: docs/design/town.md; Marnie: docs/design/town.md; Bonnie: docs/design/community.md; Walter: docs/design/animals.md; Daisy: docs/design/animals.md; News Board: docs/design/time.md
    expect(rows[1]!.querySelector("img")?.getAttribute("src")).toBe("/icons/shop-rocky.png");
    await userEvent.click(rows[1]!);
    expect(within(bar()).getByRole("heading", { name: "Rock Bottom" })).toBeInTheDocument();
    expect(TOWN_BIOS.rocky).toContain("a pet pebble named Gerald");
    expect(within(bar()).queryByRole("button", { name: /^Back/ })).not.toBeInTheDocument();
    await userEvent.click(await screen.findByRole("button", { name: "Sell to Rocky" }));
    expect(await screen.findByText("No rocks? Gerald is disappointed. Come back with something shiny!")).toBeInTheDocument();
  });
});

describe("TOWN-6: what Rocky says", () => {
  it.each([0, 1, 2, 3])("greeting %s", async (i) => {
    fakeServer([]);
    render(<MerchantScreen merchant={ROCKY_RHODES} onOffline={() => {}} random={() => i / 4 + 0.01} />);
    expect(screen.getByTestId("merchant-says")).toHaveTextContent(ROCKY_RHODES.greetings[i]!);
    await screen.findByText("Nothing for sale this season.");
  });

  it("BAG-11: buys raw stone and jewels, then says his catchphrase", async () => {
    fakeServer([
      { itemId: "gold", quantity: 10 },
      { itemId: "trout", quantity: 2 },
      { itemId: "stone", quantity: 3 },
      { itemId: "uncut-frost-sapphire", quantity: 1 },
    ]);
    const onToast = vi.fn();
    render(<BagScreen buyer="rocky" onOffline={() => {}} onToast={onToast} />);
    const tiles = within(await screen.findByRole("list", { name: "Your rocks" })).getAllByRole("button");
    expect(tiles.map((b) => b.getAttribute("aria-label"))).toEqual(["Stone, 3", "Uncut Frost Sapphire, 1"]);
    await userEvent.click(tiles[1]!);
    await userEvent.click(screen.getByRole("button", { name: "Sell 1 for 50 Peachies" }));
    await waitFor(() => expect(onToast).toHaveBeenCalledWith({ icon: "/icons/person-rocky.png", text: "+50 Peachies", says: "Never take a good rock for granite!" }));
  });
});

describe("DS-4: Rocky's portrait", () => {
  it("is listed with the other pixel icons", () => {
    expect(ALL_ICONS).toContain("person-rocky");
  });
});
