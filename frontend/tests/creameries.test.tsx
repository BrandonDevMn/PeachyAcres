import type { CreameryView } from "@shared/types";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import CreameryScreen from "../src/components/CreameryScreen";
import { FARM_BANNERS } from "../src/icons";
import { forgetKnown } from "../src/known";
import { PAGES } from "../src/menus";

// Covers docs/ux/creameries.md, and docs/design/creameries.md as the page shows it.

beforeEach(() => forgetKnown());
afterEach(() => vi.unstubAllGlobals());

const empty = (creamery: number): CreameryView => ({ creamery, making: null, ready: false });
const working = (creamery: number): CreameryView => ({ creamery, making: "cheese", ready: false });
const done = (creamery: number): CreameryView => ({ creamery, making: "mayonnaise", ready: true });

function setup(creameries: CreameryView[], bag: Record<string, number>, energy = 500) {
  const posts: [string, unknown][] = [];
  const items = Object.entries(bag).map(([itemId, quantity]) => ({ itemId, quantity }));
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const path = url.replace("/api/v1/me", "");
      if (path === "/inventory") return Response.json({ items });
      if (path === "/creameries") return Response.json({ creameries, nextCost: {} });
      posts.push([path, JSON.parse(String(init!.body))]);
      const taking = path === "/creameries/products";
      return Response.json({ creameries: creameries.map((c) => (taking ? empty(c.creamery) : working(c.creamery))), nextCost: {}, count: 1, got: taking ? [{ itemId: "mayonnaise", quantity: 2 }] : [], stats: { energy: { current: 480, max: 1000 }, health: { current: 10, max: 10 } }, items });
    }),
  );
  const spies = { onOffline: vi.fn(), onToast: vi.fn(), onWalter: vi.fn(), onStats: vi.fn() };
  function Page() {
    const [now, setNow] = useState<never[] | null>(null);
    return <CreameryScreen items={now} energy={energy} onItems={(i) => setNow(i as never[])} {...spies} />;
  }
  render(<Page />);
  return { posts, ...spies };
}
const cards = async () => within(await screen.findByRole("list", { name: "Creameries" })).getAllByRole("listitem");
const button = (name: RegExp) => screen.getByRole("button", { name });

describe("CREAMUI-1: the page", () => {
  it("has its own name and banner; with none built leads to Walter", async () => {
    expect(PAGES.creamery.name).toBe("Creamery");
    expect(FARM_BANNERS.creamery).toBe("/farm/creamery-banner.webp");
    const { onWalter } = setup([], {});
    expect(await screen.findByText("No creameries yet.")).toBeInTheDocument();
    await userEvent.click(button(/Visit Walter/));
    expect(onWalter).toHaveBeenCalled();
  });
});

describe("CREAMUI-2: a card for each", () => {
  it("shows what it's making, in a picture and in words, and the one thing to do", async () => {
    setup([empty(1), working(2), done(3)], {});
    const list = await cards();
    expect(list.map((l) => l.textContent)).toEqual(["Creamery 1EmptyLoad", "Creamery 2Making Cheese. Ready tomorrow.", "Creamery 3Mayonnaise readyTake"]);
    expect(list.map((l) => l.querySelector("img")!.getAttribute("src"))).toEqual(["empty", "working", "ready"].map((s) => `/icons/creamery-${s}.png`));
    expect(button(/Add Creamery/)).toBeInTheDocument();
  });
});

describe("CREAMUI-3: Take all", () => {
  it("takes every ready one, with a toast of what came out", async () => {
    const { posts, onToast } = setup([done(1), done(2)], {});
    await cards();
    await waitFor(() => expect(button(/^Take all/)).toBeEnabled());
    expect(button(/^Take all/)).toHaveTextContent("2 of 2 · 20 energy");
    await userEvent.click(button(/^Take all/));
    expect(posts).toEqual([["/creameries/products", { all: true }]]);
    await waitFor(() => expect(onToast).toHaveBeenCalledWith({ icon: "/icons/item-mayonnaise.png", text: "+2 Mayonnaise" }));
  });
});

describe("CREAMUI-4, CREAM-7: loading asks which recipe", () => {
  it("every recipe is listed, Yogurt saying it needs Honey", async () => {
    const { posts, onToast } = setup([empty(1)], { milk: 2, thistle: 1 });
    await cards();
    await waitFor(() => expect(button(/Load Creamery 1/)).toBeEnabled());
    await userEvent.click(button(/Load Creamery 1/));
    const sheet = screen.getByRole("dialog", { name: "What do you want to load?" });
    expect(within(sheet).getAllByRole("img", { name: /=/ }).map((i) => i.getAttribute("aria-label"))).toEqual(["1 Milk + 1 Egg + 10 energy = Mayonnaise", "1 Milk + 1 Thistle + 10 energy = Cheese", "1 Milk + 1 Honey + 10 energy = Yogurt"]);
    expect(within(sheet).getByRole("button", { name: /Yogurt/ })).toBeDisabled();
    expect(sheet).toHaveTextContent("You need Honey.");
    expect(sheet).toHaveTextContent("You have 2 Milk and 1 Thistle");
    await userEvent.click(within(sheet).getByRole("button", { name: /Cheese/ }));
    await waitFor(() => expect(posts).toEqual([["/creameries/loads", { makes: "cheese", creamery: 1 }]]));
    await waitFor(() => expect(onToast).toHaveBeenCalledWith({ icon: "/icons/creamery-working.png", text: "Loaded a creamery" }));
  });

  it("Load all says how many it can do", async () => {
    const { posts } = setup([empty(1), empty(2), empty(3)], { milk: 2, egg: 5 });
    await cards();
    await waitFor(() => expect(button(/^Load all/)).toBeEnabled());
    await userEvent.click(button(/^Load all/));
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: /Loads 2 of 3 · 20 energy/ }));
    await waitFor(() => expect(posts).toEqual([["/creameries/loads", { makes: "mayonnaise", all: true }]]));
  });
});
