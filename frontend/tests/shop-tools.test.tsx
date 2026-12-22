import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import MerchantScreen from "../src/components/MerchantScreen";
import { DAISY_MCMOO, GILL_MCREEL, ROCKY_MCPEBBLE } from "../src/merchants";

// Covers docs/design/town.md (browser side). AC-4 and AC-5 are in
// backend/tests/routes/shop-tools.test.ts.

type Server = { items: { itemId: string; quantity: number }[]; stock?: { itemId: string; price: number }[]; buys: unknown[]; refuse?: boolean; fail?: boolean };

function fakeServer(merchant: "gill" | "rocky" | "petunia" | "timber" | "marnie" | "daisy", start: Partial<Server>): Server {
  const s: Server = { items: [], buys: [], ...start };
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      if (url === "/api/v1/me/inventory") return Response.json({ items: s.items });
      if (url === `/api/v1/me/${merchant}`) return Response.json({ prices: [], ...(s.stock ? { stock: s.stock } : {}) });
      if (url === `/api/v1/me/${merchant}/purchases` && init?.method === "POST") {
        const body = JSON.parse(String(init.body)) as { itemId: string };
        s.buys.push(body);
        if (s.fail) return new Response("", { status: 500 });
        if (s.refuse) {
          s.items = [...s.items, { itemId: body.itemId, quantity: 1 }];
          return Response.json({ error: { code: "already_have", message: "You already have one." } }, { status: 409 });
        }
        s.items = [...s.items, { itemId: body.itemId, quantity: 1 }];
        return Response.json({ itemId: body.itemId, quantity: 1, goldSpent: 0, items: s.items });
      }
      throw new Error(`unexpected ${url}`);
    }),
  );
  return s;
}

const forSale = async () => within(await screen.findByRole("list", { name: "For sale" })).getAllByRole("listitem");

describe("TOWNUI-3: For sale, above the Gold line", () => {
  it.each([
    [GILL_MCREEL, "fishing-pole", "Wooden Fishing pole"],
    [ROCKY_MCPEBBLE, "pickaxe", "Wooden Pickaxe"],
  ] as const)("%s sells a starter %s", async (merchant, itemId, name) => {
    fakeServer(merchant.id, { items: [{ itemId: "gold", quantity: 10 }], stock: [{ itemId, price: 0 }] });
    render(<MerchantScreen merchant={merchant} onOffline={() => {}} />);
    const [row] = await forSale();
    expect(row).toHaveTextContent(name);
    expect(row).toHaveTextContent("Starter");
    expect(row!.querySelector("img")?.getAttribute("src")).toBe(`/icons/item-${itemId}.png`);
    // docs/ux/town-screens.md: Buy comes before Sell.
    expect(screen.getByRole("heading", { name: "Buy" }).compareDocumentPosition(screen.getByRole("heading", { name: "Sell" }))).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it("an older server without stock shows no Buy section", async () => {
    fakeServer("gill", { items: [] });
    render(<MerchantScreen merchant={GILL_MCREEL} onOffline={() => {}} />);
    await screen.findByText(GILL_MCREEL.empty);
    expect(screen.queryByRole("heading", { name: "Buy" })).not.toBeInTheDocument();
  });
});

describe("TOWN-4, TOWNUI-4: taking one free", () => {
  it("adds it, says the thank-you line, and the row turns into You have one", async () => {
    const server = fakeServer("rocky", { items: [{ itemId: "gold", quantity: 10 }], stock: [{ itemId: "pickaxe", price: 0 }] });
    render(<MerchantScreen merchant={ROCKY_MCPEBBLE} onOffline={() => {}} />);
    const [row] = await forSale();
    const button = within(row!).getByRole("button", { name: "Take one (free)" });
    expect(button.className).toContain("min-h-11");
    await userEvent.click(button);
    await waitFor(() => expect(within(row!).getByText("You have one")).toBeInTheDocument());
    expect(within(row!).queryByRole("button")).not.toBeInTheDocument();
    expect(screen.getByTestId("merchant-says")).toHaveTextContent("A fine pick! Be gentle with the rocks.");
    expect(server.buys).toEqual([{ itemId: "pickaxe" }]);
  });

  it("Gill's thank-you line", async () => {
    fakeServer("gill", { items: [], stock: [{ itemId: "fishing-pole", price: 0 }] });
    render(<MerchantScreen merchant={GILL_MCREEL} onOffline={() => {}} />);
    await userEvent.click(within((await forSale())[0]!).getByRole("button"));
    await waitFor(() => expect(screen.getByTestId("merchant-says")).toHaveTextContent("There you go! Now go hook 'em."));
  });
});

describe("TOWN-4, TOWNUI-4: you already have one", () => {
  it("You have one, no button", async () => {
    fakeServer("gill", { items: [{ itemId: "fishing-pole", quantity: 1 }], stock: [{ itemId: "fishing-pole", price: 0 }] });
    render(<MerchantScreen merchant={GILL_MCREEL} onOffline={() => {}} />);
    const [row] = await forSale();
    expect(row).toHaveTextContent("You have one");
    expect(within(row!).queryByRole("button")).not.toBeInTheDocument();
  });

  it("a 409 (taken on another device) refreshes the row", async () => {
    fakeServer("gill", { items: [], stock: [{ itemId: "fishing-pole", price: 0 }], refuse: true });
    render(<MerchantScreen merchant={GILL_MCREEL} onOffline={() => {}} />);
    await userEvent.click(within((await forSale())[0]!).getByRole("button"));
    await waitFor(async () => expect((await forSale())[0]).toHaveTextContent("You have one"));
    expect(screen.getByTestId("merchant-says")).not.toHaveTextContent("There you go");
  });

  it("a failed take shows the offline screen; a priced item (later) shows its price", async () => {
    const offline = vi.fn();
    fakeServer("gill", { items: [], stock: [{ itemId: "fishing-pole", price: 0 }], fail: true });
    render(<MerchantScreen merchant={GILL_MCREEL} onOffline={offline} />);
    await userEvent.click(within((await forSale())[0]!).getByRole("button"));
    await waitFor(() => expect(offline).toHaveBeenCalled());
    fakeServer("daisy", { items: [], stock: [{ itemId: "feed", price: 25 }] });
    render(<MerchantScreen merchant={DAISY_MCMOO} onOffline={() => {}} />);
    // docs/design/town.md and 033: priced items have − / + and a total, greyed out without the Gold.
    expect(await screen.findByRole("button", { name: "Buy 1 for 25 Gold" })).toBeDisabled();
  });
});

describe("TOWN-7, TOWNUI-4: better tools", () => {
  const stock = [
    { itemId: "pickaxe", price: 0 },
    { itemId: "stone-pickaxe", price: 100 },
    { itemId: "iron-pickaxe", price: 250 },
  ];

  it("one button each: off when it costs too much, You have one when owned, no choosing how many", async () => {
    const server = fakeServer("rocky", { items: [{ itemId: "gold", quantity: 120 }, { itemId: "pickaxe", quantity: 1 }], stock });
    const onToast = vi.fn();
    render(<MerchantScreen merchant={ROCKY_MCPEBBLE} onOffline={() => {}} onToast={onToast} />);
    const [wooden, stone, iron] = await forSale();
    expect(wooden).toHaveTextContent("You have one");
    expect(stone).toHaveTextContent("Stone Pickaxe");
    expect(stone).toHaveTextContent("9 energy, finds 1 to 2");
    const buy = within(stone!).getByRole("button", { name: "Buy Stone Pickaxe for 100 Gold" });
    await waitFor(() => expect(buy).toBeEnabled());
    expect(buy).toHaveTextContent("Buy for 100 Gold");
    expect(within(iron!).getAllByRole("button")).toHaveLength(1);
    expect(within(iron!).getByRole("button")).toBeDisabled();
    // Its own picture hasn't arrived, so it shows the Wooden one (ITEM-5).
    expect(stone!.querySelector("img")?.getAttribute("src")).toBe("/icons/item-pickaxe.png");
    await userEvent.click(buy);
    await waitFor(() => expect(stone).toHaveTextContent("You have one"));
    expect(server.buys).toEqual([{ itemId: "stone-pickaxe", quantity: 1 }]);
    expect(screen.getByTestId("merchant-says")).toHaveTextContent(ROCKY_MCPEBBLE.thanks);
    expect(onToast).toHaveBeenCalledWith(expect.objectContaining({ text: expect.stringContaining("Gold") }));
  });
});
