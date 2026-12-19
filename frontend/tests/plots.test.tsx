import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { FieldSlot, PlotSummary } from "@shared/types";
import App from "../src/App";
import FieldScreen from "../src/components/FieldScreen";
import PlotsScreen from "../src/components/PlotsScreen";
import { plotStatus, todayLines, totalOf } from "../src/home";
import { PLOTS, plotMenu } from "../src/menus";

// Covers docs/specs/044-plots.md (browser side). The server decides prices and plots.

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));
afterEach(() => vi.unstubAllGlobals());

const counts = (p: Partial<PlotSummary> & { plot: number }): PlotSummary => ({ ripe: 0, thirsty: 0, growing: 0, empty: 10, ...p });
const emptySlots: FieldSlot[] = Array.from({ length: 10 }, (_, i) => ({ slot: i + 1, crop: null, wateredDays: 0, wateredToday: false, ripe: false }));

type Fake = { plots?: PlotSummary[]; gold?: number; seeds?: number; buy?: "ok" | "409" | "fail"; plotsFail?: boolean };

function server(fake: Fake = {}) {
  let plots = fake.plots ?? [counts({ plot: 1 })];
  let gold = fake.gold ?? 0;
  const price = () => 250 * 2 ** (plots.length - 1);
  const calls: { url: string; body?: unknown }[] = [];
  const fetch = vi.fn(async (url: string, init?: RequestInit) => {
    calls.push({ url, body: init?.body ? JSON.parse(String(init.body)) : undefined });
    if (url === "/api/v1/me") return Response.json({ signedIn: true });
    if (url === "/api/v1/me/character")
      return Response.json({ character: { userName: "SunnyPeach42", iconId: "fox", date: { dayCount: 3, year: 1, month: "sprong", day: 4 }, stats: { energy: { current: 50, max: 100 }, health: { current: 10, max: 10 } } } });
    if (url === "/api/v1/me/farm") return Response.json({ farm: { name: "Bramble Farm", iconId: "cottage" } });
    if (url === "/api/v1/health") return Response.json({ ok: true, db: true });
    if (url === "/api/v1/me/inventory")
      return Response.json({ items: [...(gold ? [{ itemId: "gold", quantity: gold }] : []), ...(fake.seeds ? [{ itemId: "strawberry-seeds", quantity: fake.seeds }] : [])] });
    if (url === "/api/v1/me/mail") return Response.json({ letters: [] });
    if (url === "/api/v1/me/battle") return Response.json({ battle: null });
    if (url === "/api/v1/me/plots" && !init?.method) {
      if (fake.plotsFail) return Promise.reject(new Error("down"));
      return Response.json({ plots, nextPrice: price() });
    }
    if (url === "/api/v1/me/plots" && init?.method === "POST") {
      if (fake.buy === "fail") return Promise.reject(new Error("down"));
      if (fake.buy === "409") return Response.json({ error: { code: "not_enough_gold", message: "You need 250 Gold." } }, { status: 409 });
      gold -= price();
      plots = [...plots, counts({ plot: plots.length + 1 })];
      return Response.json({ plots, nextPrice: price(), items: gold ? [{ itemId: "gold", quantity: gold }] : [] }, { status: 201 });
    }
    if (url.startsWith("/api/v1/me/field")) {
      if (init?.method === "POST") return Response.json({ slots: emptySlots.map((s, i) => (i === 0 ? { ...s, crop: "strawberry" } : s)), items: [] });
      return Response.json({ slots: emptySlots });
    }
    throw new Error(`unexpected ${url}`);
  });
  vi.stubGlobal("fetch", fetch);
  return { fetch, calls };
}

describe("Words", () => {
  it("a plot's status", () => {
    expect(plotStatus(counts({ plot: 1, ripe: 3, thirsty: 5, growing: 5 }))).toBe("3 ripe, 5 need water");
    expect(plotStatus(counts({ plot: 1, thirsty: 1, growing: 1 }))).toBe("1 needs water");
    expect(plotStatus(counts({ plot: 1, ripe: 2 }))).toBe("2 ripe");
    expect(plotStatus(counts({ plot: 1, growing: 4 }))).toBe("Growing");
    expect(plotStatus(counts({ plot: 1 }))).toBe("Empty");
  });

  it("the Crossroads adds up every plot and points at Plots", () => {
    const farm = totalOf([counts({ plot: 1, ripe: 3, growing: 2, empty: 5 }), counts({ plot: 2, ripe: 4, thirsty: 1, growing: 1, empty: 5 })]);
    expect(farm).toEqual({ ripe: 7, thirsty: 1, growing: 3, empty: 10 });
    expect(todayLines(farm, [], "sprong").slice(0, 2)).toEqual([
      { text: "Harvest 7 ripe crops", to: "plots" },
      { text: "Water 1 crop", to: "plots" },
    ]);
  });

  it("pages", () => {
    expect(plotMenu(3).info.name).toBe("Plot 3");
    expect(plotMenu(3).parent).toBe("plots");
    expect(PLOTS.info).toContain("Plot 1 came with the house");
  });
});

describe("Farm → Plots → a plot", () => {
  it("the Plots row counts every plot; Plots lists them; a plot's page is titled and goes back", async () => {
    server({ plots: [counts({ plot: 1, ripe: 2, growing: 3, thirsty: 1 }), counts({ plot: 2 })], gold: 10 });
    render(<App />);
    await screen.findByRole("heading", { name: "Crossroads" });
    await userEvent.click(screen.getByRole("button", { name: /Go to Bramble Farm/ }));
    const plotsRow = within(screen.getByRole("list", { name: "Farm" })).getAllByRole("button")[0]!;
    await waitFor(() => expect(plotsRow).toHaveTextContent("2 ripe, 1 needs water"));
    expect(plotsRow.querySelector("img")?.getAttribute("src")).toBe("/icons/field-soil.png");
    await userEvent.click(plotsRow);

    const bar = screen.getByRole("banner");
    expect(within(bar).getByRole("heading", { name: "Plots" })).toBeInTheDocument();
    const list = await screen.findByRole("list", { name: "Your plots" });
    expect(within(list).getAllByRole("button").map((b) => b.textContent)).toEqual(["Plot 12 ripe, 1 needs water›", "Plot 2Empty›"]);
    await userEvent.click(within(list).getByRole("button", { name: /Plot 2/ }));
    expect(within(screen.getByRole("banner")).getByRole("heading", { name: "Plot 2" })).toBeInTheDocument();
    expect(await screen.findByRole("list", { name: "Field" })).toBeInTheDocument();
    await userEvent.click(within(screen.getByRole("banner")).getByRole("button", { name: "Back to Plots" }));
    expect(await screen.findByRole("list", { name: "Your plots" })).toBeInTheDocument();
  });

  it("a Today line opens Plots", async () => {
    server({ plots: [counts({ plot: 1, ripe: 1 }), counts({ plot: 2, ripe: 2 })] });
    render(<App />);
    await userEvent.click(await screen.findByRole("button", { name: /Harvest 3 ripe crops/ }));
    expect(await screen.findByRole("list", { name: "Your plots" })).toBeInTheDocument();
  });
});

describe("Buying a plot", () => {
  it("a confirm first; then the Gold goes, a toast, and the next costs double", async () => {
    server({ gold: 300 });
    const items = vi.fn();
    const toast = vi.fn();
    render(<PlotsScreen gold={300} onOpen={() => {}} onItems={items} onOffline={() => {}} onToast={toast} />);
    expect(screen.getByRole("status")).toHaveTextContent("Walking out to the fields…");
    const buyRow = within(await screen.findByRole("list", { name: "Buy land" })).getByRole("button");
    expect(buyRow).toHaveTextContent("Buy Plot 2");
    expect(buyRow).toHaveTextContent("250 Gold");
    expect(buyRow.querySelector("img")?.getAttribute("src")).toBe("/icons/field-sprout.png");

    await userEvent.click(buyRow);
    const sheet = screen.getByRole("dialog", { name: "Buy Plot 2?" });
    expect(sheet).toHaveTextContent("Buy Plot 2 for 250 Gold?");
    await userEvent.click(within(sheet).getByRole("button", { name: "Buy" }));
    await waitFor(() => expect(within(screen.getByRole("list", { name: "Your plots" })).getAllByRole("button")).toHaveLength(2));
    expect(toast).toHaveBeenCalledWith({ icon: "/icons/item-gold.png", text: "−250 Gold" });
    expect(items).toHaveBeenCalledWith([{ itemId: "gold", quantity: 50 }]);
    expect(within(screen.getByRole("list", { name: "Buy land" })).getByRole("button")).toHaveTextContent("Buy Plot 3");
  });

  it("names the plot it buys; Not now buys nothing", async () => {
    const { calls } = server({ gold: 300 });
    render(<PlotsScreen gold={300} onOpen={() => {}} onOffline={() => {}} />);
    await userEvent.click(within(await screen.findByRole("list", { name: "Buy land" })).getByRole("button"));
    await userEvent.click(screen.getByRole("button", { name: "Not now" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(calls.filter((c) => c.url === "/api/v1/me/plots" && c.body)).toEqual([]);
    await userEvent.click(within(screen.getByRole("list", { name: "Buy land" })).getByRole("button"));
    await userEvent.click(screen.getByRole("button", { name: "Buy" }));
    await waitFor(() => expect(calls.filter((c) => c.body)).toEqual([{ url: "/api/v1/me/plots", body: { plot: 2 } }]));
  });

  it("greyed out with too little Gold", async () => {
    server({ gold: 249 });
    render(<PlotsScreen gold={249} onOpen={() => {}} onOffline={() => {}} />);
    const row = within(await screen.findByRole("list", { name: "Buy land" })).getByRole("button");
    expect(row).toBeDisabled();
    expect(row).toHaveTextContent("You need 250 Gold");
  });

  it("prices past a thousand read with a comma", async () => {
    server({ plots: [1, 2, 3, 4].map((plot) => counts({ plot })) });
    render(<PlotsScreen gold={null} onOpen={() => {}} onOffline={() => {}} />);
    expect(within(await screen.findByRole("list", { name: "Buy land" })).getByRole("button")).toHaveTextContent("2,000 Gold");
  });

  it("a refusal shows the server's words; failures go offline", async () => {
    server({ gold: 300, buy: "409" });
    const first = render(<PlotsScreen gold={300} onOpen={() => {}} onOffline={() => {}} />);
    await userEvent.click(within(await first.findByRole("list", { name: "Buy land" })).getByRole("button"));
    await userEvent.click(first.getByRole("button", { name: "Buy" }));
    expect(await first.findByText("You need 250 Gold.")).toBeInTheDocument();
    first.unmount();

    const offline = vi.fn();
    server({ gold: 300, buy: "fail" });
    const second = render(<PlotsScreen gold={300} onOpen={() => {}} onOffline={offline} />);
    await userEvent.click(within(await second.findByRole("list", { name: "Buy land" })).getByRole("button"));
    await userEvent.click(second.getByRole("button", { name: "Buy" }));
    await waitFor(() => expect(offline).toHaveBeenCalled());
    second.unmount();

    const offline2 = vi.fn();
    server({ plotsFail: true });
    render(<PlotsScreen gold={0} onOpen={() => {}} onOffline={offline2} />);
    await waitFor(() => expect(offline2).toHaveBeenCalled());
  });
});

describe("A bought plot's field", () => {
  it("reads and acts on its own plot", async () => {
    const { calls } = server({ seeds: 3 });
    render(<FieldScreen plot={2} date={{ dayCount: 3, year: 1, month: "sprong", day: 4 }} onStats={() => {}} onOffline={() => {}} />);
    await userEvent.click(within(await screen.findByRole("list", { name: "Field" })).getAllByRole("button")[0]!);
    await userEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: /Plant/ }));
    await waitFor(() => expect(calls.some((c) => c.url === "/api/v1/me/field/plantings")).toBe(true));
    expect(calls.find((c) => c.url.startsWith("/api/v1/me/field?"))?.url).toBe("/api/v1/me/field?plot=2");
    expect(calls.find((c) => c.url === "/api/v1/me/field/plantings")?.body).toEqual({ slot: 1, plot: 2 });
  });
});
