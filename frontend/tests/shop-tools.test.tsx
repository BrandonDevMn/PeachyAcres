import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import MerchantScreen from "../src/components/MerchantScreen";
import { DAISY_GRAZER, GILL_NETTER, ROCKY_RHODES } from "../src/merchants";

// Covers docs/design/town.md (browser side). AC-4 and AC-5 are in
// backend/tests/routes/shop-tools.test.ts.

type Server = { items: { itemId: string; quantity: number }[]; stock?: { itemId: string; price: number }[]; buys: unknown[]; refuse?: boolean; fail?: boolean };

function fakeServer(merchant: "gill" | "rocky" | "petunia" | "walter" | "marnie" | "daisy", start: Partial<Server>): Server {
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

describe("TOWNUI-3: the Buy tab", () => {
  it.each([
    [GILL_NETTER, "fishing-pole", "Trusty Fishing pole"],
    [ROCKY_RHODES, "pickaxe", "Trusty Pickaxe"],
  ] as const)("%s sells a starter %s", async (merchant, itemId, name) => {
    fakeServer(merchant.id, { items: [{ itemId: "gold", quantity: 10 }], stock: [{ itemId, price: 0 }] });
    render(<MerchantScreen merchant={merchant} onOffline={() => {}} />);
    const [row] = await forSale();
    expect(row).toHaveTextContent(name);
    expect(row).toHaveTextContent("Yours for free");
    expect(row!.querySelector("img")?.getAttribute("src")).toBe(`/icons/item-${itemId}.png`);
    expect(screen.getAllByRole("tab").map((t) => t.textContent)).toEqual(["Buy", "Talk"]);
  });

  it("with nothing in stock, Buy says so", async () => {
    fakeServer("gill", { items: [] });
    render(<MerchantScreen merchant={GILL_NETTER} onOffline={() => {}} />);
    expect(await screen.findByText("Nothing for sale this season.")).toBeVisible();
  });
});

describe("TOWN-4, TOWNUI-4: taking one free", () => {
  it("adds it, says the thank-you line, and its row goes", async () => {
    const server = fakeServer("rocky", { items: [{ itemId: "gold", quantity: 10 }], stock: [{ itemId: "pickaxe", price: 0 }] });
    render(<MerchantScreen merchant={ROCKY_RHODES} onOffline={() => {}} />);
    const [row] = await forSale();
    const button = within(row!).getByRole("button", { name: "Take it (free)" });
    expect(button.className).toContain("min-h-11");
    await userEvent.click(button);
    await waitFor(() => expect(row).not.toBeInTheDocument());
    expect(screen.getByTestId("merchant-says")).toHaveTextContent("A fine pick! Be gentle with the rocks.");
    expect(server.buys).toEqual([{ itemId: "pickaxe" }]);
  });

  it("Gill's thank-you line", async () => {
    fakeServer("gill", { items: [], stock: [{ itemId: "fishing-pole", price: 0 }] });
    render(<MerchantScreen merchant={GILL_NETTER} onOffline={() => {}} />);
    await userEvent.click(within((await forSale())[0]!).getByRole("button"));
    await waitFor(() => expect(screen.getByTestId("merchant-says")).toHaveTextContent("There you go! Now go hook 'em."));
  });
});

describe("TOWN-4, TOWNUI-4: you already have it", () => {
  it("it isn't in the shop, but a better one of its kind doesn't hide it", async () => {
    fakeServer("gill", { items: [{ itemId: "fishing-pole", quantity: 1 }], stock: [{ itemId: "fishing-pole", price: 0 }, { itemId: "iron-fishing-pole", price: 1000 }] });
    const { unmount } = render(<MerchantScreen merchant={GILL_NETTER} onOffline={() => {}} />);
    await waitFor(() => expect(screen.getByRole("list", { name: "For sale" })).toHaveTextContent(/^Iron Fishing pole/));
    expect(await forSale()).toHaveLength(1);
    unmount();
    fakeServer("rocky", { items: [{ itemId: "iron-pickaxe", quantity: 1 }], stock: [{ itemId: "pickaxe", price: 0 }] });
    render(<MerchantScreen merchant={ROCKY_RHODES} onOffline={() => {}} />);
    expect((await forSale())[0]).toHaveTextContent("Trusty Pickaxe");
  });

  it("a 409 (taken on another device) takes the row away", async () => {
    fakeServer("gill", { items: [], stock: [{ itemId: "fishing-pole", price: 0 }], refuse: true });
    render(<MerchantScreen merchant={GILL_NETTER} onOffline={() => {}} />);
    await userEvent.click(within((await forSale())[0]!).getByRole("button"));
    await waitFor(() => expect(screen.queryByRole("listitem")).not.toBeInTheDocument());
    expect(screen.getByTestId("merchant-says")).not.toHaveTextContent("There you go");
  });

  it("a failed take shows the offline screen; a priced item (later) shows its price", async () => {
    const offline = vi.fn();
    fakeServer("gill", { items: [], stock: [{ itemId: "fishing-pole", price: 0 }], fail: true });
    render(<MerchantScreen merchant={GILL_NETTER} onOffline={offline} />);
    await userEvent.click(within((await forSale())[0]!).getByRole("button"));
    await waitFor(() => expect(offline).toHaveBeenCalled());
    fakeServer("daisy", { items: [], stock: [{ itemId: "feed", price: 25 }] });
    render(<MerchantScreen merchant={DAISY_GRAZER} onOffline={() => {}} />);
    // docs/design/town.md and 033: priced items have − / + and a total, greyed out without the Peachies.
    expect(await screen.findByRole("button", { name: "Buy 1 for 25 Peachies" })).toBeDisabled();
  });
});

describe("TOWN-7, TOWNUI-4: better tools", () => {
  const stock = [
    { itemId: "pickaxe", price: 0 },
    { itemId: "stone-pickaxe", price: 100 },
    { itemId: "iron-pickaxe", price: 250 },
  ];

  it("one button each: off when it costs too much, how many you have, no choosing how many", async () => {
    const server = fakeServer("rocky", { items: [{ itemId: "gold", quantity: 120 }, { itemId: "pickaxe", quantity: 1 }], stock });
    const onToast = vi.fn();
    render(<MerchantScreen merchant={ROCKY_RHODES} onOffline={() => {}} onToast={onToast} />);
    await waitFor(() => expect(screen.getByRole("list", { name: "For sale" })).not.toHaveTextContent("Trusty"));
    const [stone, iron] = await forSale();
    expect(stone).toHaveTextContent("Stone Pickaxe");
    expect(stone).toHaveTextContent("60 energy a try, +5% chance, lasts 150 uses");
    const buy = within(stone!).getByRole("button", { name: "Buy Stone Pickaxe for 100 Peachies" });
    await waitFor(() => expect(buy).toBeEnabled());
    expect(buy).toHaveTextContent("Buy for 100 Peachies");
    expect(within(iron!).getAllByRole("button")).toHaveLength(1);
    expect(within(iron!).getByRole("button")).toBeDisabled();
    expect(stone!.querySelector("img")?.getAttribute("src")).toBe("/icons/item-stone-pickaxe.png");
    await userEvent.click(buy);
    await waitFor(() => expect(stone).toHaveTextContent("You have 1"));
    expect(within(stone!).getByRole("button", { name: "Buy Stone Pickaxe for 100 Peachies" })).toBeInTheDocument(); // TOWN-7: another any time
    expect(server.buys).toEqual([{ itemId: "stone-pickaxe", quantity: 1 }]);
    expect(screen.getByTestId("merchant-says")).toHaveTextContent(ROCKY_RHODES.thanks);
    expect(onToast).toHaveBeenCalledWith(expect.objectContaining({ text: expect.stringContaining("Peachies") }));
  });
});
