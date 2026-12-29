import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import MerchantScreen from "../src/components/MerchantScreen";
import { TOWN_BIOS } from "../src/menus";
import { PETUNIA_POTTS } from "../src/merchants";

// Covers docs/design/town.md (browser side; the server's are in
// backend/tests/routes/petunia-mcsprout.test.ts).

function fakeServer(items: { itemId: string; quantity: number }[], stock = [{ itemId: "watering-can", price: 0 }, { itemId: "strawberry-seeds", price: 10 }]) {
  let backpack = items;
  const buys: unknown[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      if (url === "/api/v1/me/inventory") return Response.json({ items: backpack });
      if (url === "/api/v1/me/petunia") return Response.json({ prices: [{ itemId: "strawberry", price: 40 }], stock });
      if (url === "/api/v1/me/petunia/purchases") {
        const body = JSON.parse(String(init!.body)) as { itemId: string; quantity?: number };
        buys.push(body);
        const n = body.quantity ?? 1;
        const cost = body.itemId === "watering-can" ? 0 : 10 * n;
        backpack = [...backpack.map((i) => (i.itemId === "gold" ? { ...i, quantity: i.quantity - cost } : i)), { itemId: body.itemId, quantity: n }];
        return Response.json({ itemId: body.itemId, quantity: n, goldSpent: cost, items: backpack });
      }
      throw new Error(`unexpected ${url}`);
    }),
  );
  return buys;
}

describe("TOWN-1, TOWN-6: Petunia", () => {
  it("her bio and greeting lines", () => {
    expect(TOWN_BIOS.petunia).toContain("considers Winter a personal insult");
    expect(PETUNIA_POTTS.catchphrase).toBe("Lettuce do business!");
    expect(PETUNIA_POTTS.greetings).toHaveLength(4);
  });

  it("in Winter she only says her Winter line", async () => {
    fakeServer([], [{ itemId: "watering-can", price: 0 }]);
    render(<MerchantScreen merchant={PETUNIA_POTTS} month="winturr" onOffline={() => {}} />);
    expect(screen.getByTestId("merchant-says")).toHaveTextContent("Winter. Ugh. Don't get me started. Come back in Spring!");
    await screen.findByRole("list", { name: "For sale" });
  });
});

describe("TOWN-2, TOWN-5: the can and the seeds", () => {
  it("the free can, then seeds with − / + (docs/ux/town-screens.md), never past what Peachies pays for", async () => {
    const buys = fakeServer([{ itemId: "gold", quantity: 30 }]);
    const onToast = vi.fn();
    render(<MerchantScreen merchant={PETUNIA_POTTS} month="sprong" onOffline={() => {}} onToast={onToast} />);
    const rows = within(await screen.findByRole("list", { name: "For sale" })).getAllByRole("listitem");
    expect(rows[0]).toHaveTextContent("Watering can");
    expect(rows[1]).toHaveTextContent("Strawberry seeds");
    expect(rows[1]).toHaveTextContent("10 Peachies each");
    const more = within(rows[1]!).getByRole("button", { name: "More Strawberry seeds" });
    await userEvent.click(more);
    await userEvent.click(more);
    expect(more).toBeDisabled(); // 30 Peachies pays for 3
    expect(within(rows[1]!).getByLabelText("3 Strawberry seeds")).toBeInTheDocument();
    await userEvent.click(within(rows[0]!).getByRole("button", { name: "Take it (free)" }));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Take it (free)" })).not.toBeInTheDocument()); // TOWN-4
    expect(onToast).toHaveBeenLastCalledWith({ icon: "/icons/item-watering-can.png", text: "+1 Trusty Watering can" });
    await userEvent.click(within(rows[1]!).getByRole("button", { name: "Fewer Strawberry seeds" }));
    await userEvent.click(within(rows[1]!).getByRole("button", { name: "Buy 2 for 20 Peachies" }));
    await waitFor(() => expect(onToast).toHaveBeenLastCalledWith({ icon: "/icons/item-gold.png", text: "−20 Peachies" }));
    expect(screen.getByTestId("merchant-says")).toHaveTextContent("Lettuce do business!");
    expect(buys).toEqual([{ itemId: "watering-can" }, { itemId: "strawberry-seeds", quantity: 2 }]);
  });
});
