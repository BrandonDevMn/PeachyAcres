import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import App from "../src/App";
import MerchantScreen from "../src/components/MerchantScreen";
import { ALL_ICONS } from "../src/icons";
import { ROCKY } from "../src/menus";
import { ROCKY_MCPEBBLE } from "../src/merchants";

// Covers docs/design/town.md (browser side). AC-3 and AC-4 are
// in backend/tests/routes/rocky-mcpebble.test.ts; AC-5 in player-isolation.test.ts.

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));

const PRICES = [
  { itemId: "stone", price: 2 },
  { itemId: "bloomstone", price: 50 },
  { itemId: "sunburst-ruby", price: 50 },
  { itemId: "amberleaf", price: 50 },
  { itemId: "frost-sapphire", price: 50 },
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

describe("TOWN-1: Rocky in Peachyville", () => {
  it("second after Gill; his page, bio pop-up and back row", async () => {
    fakeServer([{ itemId: "gold", quantity: 10 }]);
    render(<App />);
    await screen.findByRole("heading", { name: "Crossroads" });
    await userEvent.click(screen.getByRole("button", { name: /Go to Peachyville/ }));
    const rows = within(await screen.findByRole("list", { name: "People" })).getAllByRole("button");
    expect(rows.map((r) => r.querySelector(".font-bold")?.textContent)).toEqual(["Gill McReel", "Rocky McPebble", "Petunia McSprout", "Timber McStump", "Marnie McKeepsake", "Bonnie McTogether", "Walter McHammer", "Daisy McMoo", "Lola McLucky", "News Board"]); // Lola: docs/design/casino.md; Petunia: docs/design/town.md; Timber: docs/design/town.md; Marnie: docs/design/town.md; Bonnie: docs/design/community.md; Walter: docs/design/animals.md; Daisy: docs/design/animals.md; News Board: docs/design/time.md
    expect(rows[1]).toHaveTextContent("Buys stone and jewels");
    expect(rows[1]!.querySelector("img")?.getAttribute("src")).toBe("/icons/person-rocky.png");
    await userEvent.click(rows[1]!);
    expect(within(bar()).getByRole("heading", { name: "Rocky McPebble" })).toBeInTheDocument();
    await userEvent.click(within(bar()).getByRole("button", { name: "About Rocky McPebble" }));
    expect(screen.getByRole("dialog", { name: "Rocky McPebble" })).toHaveTextContent(ROCKY.info);
    expect(ROCKY.info).toContain("a pet pebble named Gerald");
    await userEvent.click(screen.getByRole("button", { name: "Got it" }));
    expect(within(bar()).getAllByRole("button")[0]).toHaveAccessibleName("Back to Peachyville");
    expect(await screen.findByText("No rocks? Gerald is disappointed. Come back with something shiny!")).toBeInTheDocument();
  });
});

describe("TOWN-6: what Rocky says", () => {
  it.each([0, 1, 2, 3])("greeting %s", async (i) => {
    fakeServer([]);
    render(<MerchantScreen merchant={ROCKY_MCPEBBLE} onOffline={() => {}} random={() => i / 4 + 0.01} />);
    expect(screen.getByTestId("merchant-says")).toHaveTextContent(ROCKY_MCPEBBLE.greetings[i]!);
    await screen.findByText(ROCKY_MCPEBBLE.empty);
  });

  it("sells stone and jewels, then says his catchphrase", async () => {
    fakeServer([
      { itemId: "gold", quantity: 10 },
      { itemId: "trout", quantity: 2 },
      { itemId: "stone", quantity: 3 },
      { itemId: "frost-sapphire", quantity: 1 },
    ]);
    const onToast = vi.fn();
    render(<MerchantScreen merchant={ROCKY_MCPEBBLE} onOffline={() => {}} onToast={onToast} />);
    const rows = within(await screen.findByRole("list", { name: "Your rocks" })).getAllByRole("listitem");
    expect(rows.map((r) => r.querySelector(".font-bold")?.textContent)).toEqual(["Stone ×3", "Frost Sapphire ×1"]);
    await userEvent.click(within(rows[1]!).getByRole("button", { name: "Sell 1 for 50 Gold" }));
    await waitFor(() => expect(onToast).toHaveBeenCalledWith({ icon: "/icons/item-gold.png", text: "+50 Gold" }));
    expect(screen.getByTestId("merchant-says")).toHaveTextContent("Never take a good rock for granite!");
  });
});

describe("DS-4: Rocky's portrait", () => {
  it("is listed with the other pixel icons", () => {
    expect(ALL_ICONS).toContain("person-rocky");
  });
});
