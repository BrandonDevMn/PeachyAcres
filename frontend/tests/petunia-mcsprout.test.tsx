import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import MerchantScreen from "../src/components/MerchantScreen";
import { PETUNIA } from "../src/menus";
import { PETUNIA_MCSPROUT } from "../src/merchants";

// Covers docs/specs/030-petunia-mcsprout.md, AC-1 to AC-4 (browser side; the server's are in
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

describe("AC-1: Petunia", () => {
  it("her bio and greeting lines", () => {
    expect(PETUNIA.info).toContain("considers Winturr a personal insult");
    expect(PETUNIA_MCSPROUT.catchphrase).toBe("Lettuce do business!");
    expect(PETUNIA_MCSPROUT.greetings).toHaveLength(4);
  });

  it("in Winturr she only says her Winturr line", async () => {
    fakeServer([], [{ itemId: "watering-can", price: 0 }]);
    render(<MerchantScreen merchant={PETUNIA_MCSPROUT} month="winturr" onOffline={() => {}} />);
    expect(screen.getByTestId("merchant-says")).toHaveTextContent("Winturr. Ugh. Don't get me started. Come back in Sprong!");
    await screen.findByText(PETUNIA_MCSPROUT.empty);
  });
});

describe("AC-2 and AC-3: the can and the seeds", () => {
  it("the free can, then Buy 1 and Buy 5 seeds (greyed out without the Gold)", async () => {
    const buys = fakeServer([{ itemId: "gold", quantity: 30 }]);
    render(<MerchantScreen merchant={PETUNIA_MCSPROUT} month="sprong" onOffline={() => {}} />);
    const rows = within(await screen.findByRole("list", { name: "For sale" })).getAllByRole("listitem");
    expect(rows[0]).toHaveTextContent("Watering can");
    expect(rows[1]).toHaveTextContent("Strawberry seeds");
    expect(rows[1]).toHaveTextContent("10 Gold each");
    expect(within(rows[1]!).getByRole("button", { name: "Buy 5 (50 Gold)" })).toBeDisabled();
    await userEvent.click(within(rows[0]!).getByRole("button", { name: "Take one (free)" }));
    await waitFor(() => expect(within(rows[0]!).getByText("You have one")).toBeInTheDocument());
    await userEvent.click(within(rows[1]!).getByRole("button", { name: "Buy 1 (10 Gold)" }));
    await waitFor(() => expect(screen.getByTestId("gold")).toHaveTextContent("20"));
    expect(screen.getByTestId("merchant-says")).toHaveTextContent("Lettuce do business!");
    expect(buys).toEqual([{ itemId: "watering-can" }, { itemId: "strawberry-seeds", quantity: 1 }]);
  });
});
