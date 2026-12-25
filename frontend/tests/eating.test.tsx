import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import BagScreen from "../src/components/BagScreen";

// Covers docs/ux/bag-and-you.md BAG-8, and docs/design/kitchen.md as the Bag shows it.

afterEach(() => vi.unstubAllGlobals());

const at = (health: number, energy: number) => ({ health: { current: health, max: 14 }, energy: { current: energy, max: 1400 } });

async function openEggs(extra: Partial<Parameters<typeof BagScreen>[0]> = {}, answer?: () => Response) {
  let left = 2;
  const meals: unknown[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const items = () => (left ? [{ itemId: "scrambled-eggs", quantity: left }] : []);
      if (url === "/api/v1/me/inventory") return Response.json({ items: items() });
      meals.push(JSON.parse(String(init!.body)));
      if (answer) return answer();
      left--;
      return Response.json({ itemId: "scrambled-eggs", health: 3, energy: 100, stats: at(13, 9), items: items() });
    }),
  );
  const spies = { onStats: vi.fn(), onToast: vi.fn(), onOffline: vi.fn() };
  render(<BagScreen stats={at(10, 4)} {...spies} {...extra} />);
  await userEvent.click(await screen.findByRole("button", { name: "Scrambled Eggs, 2" }));
  return { meals, ...spies };
}
const eat = () => screen.getByRole("button", { name: "Eat" });

describe("BAG-8, COOK-4: eating from the Bag", () => {
  it("says what it gives, eats one at a time, and closes with the last", async () => {
    const { meals, onStats, onToast } = await openEggs();
    expect(screen.getByTestId("item-card")).toHaveTextContent("+3 health, +100 energy");
    await userEvent.click(eat());
    expect(await screen.findByRole("heading", { name: "Scrambled Eggs ×1" })).toBeInTheDocument();
    expect(onStats).toHaveBeenCalledWith(at(13, 9));
    expect(onToast).toHaveBeenCalledWith({ icon: "/icons/item-scrambled-eggs.png", text: "+3 health, +100 energy" });
    await userEvent.click(eat());
    await waitFor(() => expect(screen.queryByTestId("item-card")).not.toBeInTheDocument());
    expect(meals).toEqual([{ itemId: "scrambled-eggs" }, { itemId: "scrambled-eggs" }]);
  });

  it("COOK-5, COOK-6: off when full or in a battle, saying why", async () => {
    await openEggs({ stats: at(14, 1400) });
    expect(eat()).toBeDisabled();
    expect(screen.getByRole("status")).toHaveTextContent("You're full.");
  });
  it("COOK-5, COOK-7: Coffee is drunk, and off when energy is full, even when hurt", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ items: [{ itemId: "coffee", quantity: 1 }] })));
    render(<BagScreen stats={at(5, 1400)} onOffline={() => {}} />);
    await userEvent.click(await screen.findByRole("button", { name: "Coffee, 1" }));
    expect(within(screen.getByTestId("item-card")).getByText("+500 energy")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Drink" })).toBeDisabled();
    expect(screen.getByRole("status")).toHaveTextContent("Your energy is full.");
  });
  it("COOK-7: Milk is drunk too", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ items: [{ itemId: "milk", quantity: 1 }] })));
    render(<BagScreen stats={at(5, 90)} onOffline={() => {}} />);
    await userEvent.click(await screen.findByRole("button", { name: "Milk, 1" }));
    expect(screen.getByTestId("item-card")).toHaveTextContent("+1 health, +60 energy");
    expect(screen.getByRole("button", { name: "Drink" })).toBeInTheDocument();
  });
  it("COOK-6: in a battle", async () => {
    await openEggs({ inBattle: true });
    expect(eat()).toBeDisabled();
    expect(screen.getByRole("status")).toHaveTextContent("Eat from its Item button.");
  });

  it("a refusal shows the server's words; a failure goes offline", async () => {
    await openEggs({}, () => Response.json({ error: { code: "not_hungry", message: "Not now." } }, { status: 409 }));
    await userEvent.click(eat());
    expect(await screen.findByText("Not now.")).toBeInTheDocument();
  });
  it("a failure goes offline", async () => {
    const { onOffline } = await openEggs({}, () => new Response("", { status: 500 }));
    await userEvent.click(eat());
    await waitFor(() => expect(onOffline).toHaveBeenCalled());
  });
});
