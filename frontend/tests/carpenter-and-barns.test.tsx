import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "../src/App";
import { BarnScreen, BarnsScreen } from "../src/components/BarnsScreen";
import CarpenterScreen from "../src/components/CarpenterScreen";
import { WALTER_SAYS } from "../src/carpenter";
import { ALL_ICONS } from "../src/icons";
import { WALTER, barnMenu } from "../src/menus";
import { plotsOf } from "./helpers/fakePlots";

// Covers docs/design/animals.md (browser side). The server decides costs and barns.

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));
afterEach(() => vi.unstubAllGlobals());

const cost = (n: number) => ({ "oak-wood": 100 * 2 ** (n - 1), stone: 100 * 2 ** (n - 1), gold: 100 * 2 ** (n - 1) });
const barn = (n: number) => ({ barn: n, stalls: [null, null, null, null], trough: 0 });

type Fake = { barns?: number; items?: Record<string, number>; build?: "ok" | "409" | "fail"; barnsFail?: boolean };

function server(fake: Fake = {}) {
  let owned = fake.barns ?? 0;
  let items = { ...(fake.items ?? {}) };
  const bag = () => Object.entries(items).filter(([, q]) => q > 0).map(([itemId, quantity]) => ({ itemId, quantity }));
  const posts: unknown[] = [];
  const fetch = vi.fn(async (url: string, init?: RequestInit) => {
    if (url === "/api/v1/me") return Response.json({ signedIn: true });
    if (url === "/api/v1/me/character") return Response.json({ character: { userName: "SunnyPeach42", iconId: "fox", date: { dayCount: 0, year: 1, month: "sprong", day: 1 } } });
    if (url === "/api/v1/me/farm") return Response.json({ farm: { name: "Bramble Farm", iconId: "cottage" } });
    if (url === "/api/v1/health") return Response.json({ ok: true, db: true });
    if (url === "/api/v1/me/inventory") return Response.json({ items: bag() });
    if (url === "/api/v1/me/plots") return Response.json(plotsOf([]));
    if (url === "/api/v1/me/mail") return Response.json({ letters: [] });
    if (url === "/api/v1/me/battle") return Response.json({ battle: null });
    if (url === "/api/v1/me/coops") return Response.json({ coops: [], nextCost: cost(1) }); // docs/design/animals.md
    if (url === "/api/v1/me/dogs") return Response.json({ beds: [], nextCost: { "oak-wood": 50, gold: 50 } }); // docs/design/dogs.md
    if (url === "/api/v1/me/barns" && !init?.method) {
      if (fake.barnsFail) return Promise.reject(new Error("down"));
      return Response.json({ barns: Array.from({ length: owned }, (_, i) => barn(i + 1)), nextCost: cost(owned + 1) });
    }
    if (url === "/api/v1/me/barns" && init?.method === "POST") {
      posts.push(JSON.parse(String(init.body)));
      if (fake.build === "fail") return Promise.reject(new Error("down"));
      if (fake.build === "409") return Response.json({ error: { code: "not_enough", message: "You need 40 more Stone." } }, { status: 409 });
      const c = cost(owned + 1);
      for (const [k, v] of Object.entries(c)) items[k] = (items[k] ?? 0) - v;
      owned += 1;
      return Response.json({ barns: Array.from({ length: owned }, (_, i) => barn(i + 1)), nextCost: cost(owned + 1), items: bag() }, { status: 201 });
    }
    throw new Error(`unexpected ${url}`);
  });
  vi.stubGlobal("fetch", fetch);
  return { fetch, posts };
}

const ENOUGH = { "oak-wood": 150, stone: 100, gold: 120 };

describe("ANIMAL-1, ANIMAL-10: Walter McHammer", () => {
  it("a town tile after Bonnie; his page, bio and art", async () => {
    server({ items: ENOUGH });
    render(<App />);
    await screen.findByRole("heading", { name: "Crossroads" });
    await userEvent.click(screen.getByRole("button", { name: "Go to Peachyville" }));
    const tile = within(screen.getByRole("list", { name: "People" })).getByRole("button", { name: "Walter McHammer, Builds barns for your farm" });
    expect(tile.querySelector("img")?.getAttribute("src")).toBe("/icons/person-walter.png");
    await userEvent.click(tile);
    const bar = screen.getByRole("banner");
    expect(within(bar).getByRole("heading", { name: "Walter McHammer" })).toBeInTheDocument();
    expect(WALTER_SAYS.greetings).toContain((await screen.findByTestId("walter-says")).textContent);
    await userEvent.click(within(bar).getByRole("button", { name: "About Walter McHammer" }));
    expect(screen.getByRole("dialog", { name: "Walter McHammer" })).toHaveTextContent(WALTER.info);
    expect(ALL_ICONS).toEqual(expect.arrayContaining(["person-walter", "menu-barns", "barn-stall", "barn-trough"]));
  });

  it("the cost and what you have; a confirm first; then his built line, a toast, and double next time", async () => {
    const toast = vi.fn();
    const items = vi.fn();
    const { posts } = server({ items: ENOUGH });
    render(<CarpenterScreen onOffline={() => {}} onToast={toast} onItems={items} random={() => 0} />);
    expect(screen.getByRole("status")).toHaveTextContent("Walter is sharpening his pencil…");
    expect(await screen.findByTestId("walter-says")).toHaveTextContent(WALTER_SAYS.greetings[0]);
    const costs = within(screen.getByRole("list", { name: "Barn cost" })).getAllByRole("listitem").map((li) => li.textContent);
    expect(costs).toEqual(["100 Oak WoodYou have 150", "100 StoneYou have 100", "100 GoldYou have 120"]);
    await userEvent.click(screen.getByRole("button", { name: "Build Barn 1" }));
    const sheet = screen.getByRole("dialog", { name: "Build Barn 1?" });
    expect(sheet).toHaveTextContent("Build Barn 1 for 100 Oak Wood, 100 Stone and 100 Gold?");
    await userEvent.click(within(sheet).getByRole("button", { name: "Build" }));
    expect(await screen.findByText(WALTER_SAYS.built)).toBeInTheDocument();
    expect(posts).toEqual([{ barn: 1 }]);
    expect(toast).toHaveBeenCalledWith({ icon: "/icons/menu-barns.png", text: "Barn 1 built" });
    expect(items).toHaveBeenLastCalledWith([{ itemId: "oak-wood", quantity: 50 }, { itemId: "gold", quantity: 20 }]);
    expect(screen.getByRole("heading", { name: "Build Barn 2" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Build Barn 2" })).toBeDisabled();
  });

  it("short of something: greyed, says what's missing, and his short line", async () => {
    server({ items: { "oak-wood": 100, stone: 60 } });
    render(<CarpenterScreen onOffline={() => {}} />);
    expect(await screen.findByTestId("walter-says")).toHaveTextContent(WALTER_SAYS.short);
    expect(screen.getByRole("button", { name: "Build Barn 1" })).toBeDisabled();
    const costs = within(screen.getByRole("list", { name: "Barn cost" })).getAllByRole("listitem").map((li) => li.textContent);
    expect(costs).toEqual(["100 Oak WoodYou have 100", "100 StoneYou need 40 more", "100 GoldYou need 100 more"]);
  });

  it("Not now builds nothing; a refusal re-reads with his short line; failures go offline", async () => {
    const { posts } = server({ items: ENOUGH, build: "409" });
    const first = render(<CarpenterScreen onOffline={() => {}} random={() => 0} />);
    await userEvent.click(await first.findByRole("button", { name: "Build Barn 1" }));
    await userEvent.click(first.getByRole("button", { name: "Not now" }));
    await waitFor(() => expect(first.queryByRole("dialog")).not.toBeInTheDocument());
    expect(posts).toEqual([]);
    await userEvent.click(first.getByRole("button", { name: "Build Barn 1" }));
    await userEvent.click(first.getByRole("button", { name: "Build" }));
    expect(await first.findByText(WALTER_SAYS.short)).toBeInTheDocument();
    first.unmount();

    const offline = vi.fn();
    server({ items: ENOUGH, build: "fail" });
    const second = render(<CarpenterScreen onOffline={offline} />);
    await userEvent.click(await second.findByRole("button", { name: "Build Barn 1" }));
    await userEvent.click(second.getByRole("button", { name: "Build" }));
    await waitFor(() => expect(offline).toHaveBeenCalled());
    second.unmount();

    const offline2 = vi.fn();
    server({ barnsFail: true });
    render(<CarpenterScreen onOffline={offline2} />);
    await waitFor(() => expect(offline2).toHaveBeenCalled());
  });
});

describe("ANIMAL-3, ANIMAL-9: barns on the farm", () => {
  it("no Barns row until the first barn", async () => {
    server();
    render(<App />);
    await screen.findByRole("heading", { name: "Crossroads" });
    await userEvent.click(screen.getByRole("button", { name: /Go to Bramble Farm/ }));
    await waitFor(() => expect(within(screen.getByRole("list", { name: "Farm" })).getAllByRole("button")).toHaveLength(3));
    expect(screen.queryByRole("button", { name: /Barns/ })).not.toBeInTheDocument();
  });

  it("with barns: the row after Plots, the list, and a barn's page with 4 stalls and the trough", async () => {
    server({ barns: 2 });
    render(<App />);
    await screen.findByRole("heading", { name: "Crossroads" });
    await userEvent.click(screen.getByRole("button", { name: /Go to Bramble Farm/ }));
    const farm = screen.getByRole("list", { name: "Farm" });
    await waitFor(() => expect(within(farm).getAllByRole("button").map((b) => b.querySelector(".font-bold")?.textContent)).toEqual(["Plots", "Barns", "Sleep", "Mailbox"]));
    const row = within(farm).getAllByRole("button")[1]!;
    expect(row).toHaveTextContent("2 barns");
    expect(row.querySelector("img")?.getAttribute("src")).toBe("/icons/menu-barns.png");
    await userEvent.click(row);

    const list = await screen.findByRole("list", { name: "Your barns" });
    expect(within(list).getAllByRole("button").map((b) => b.textContent)).toEqual(["Barn 10 of 4 stalls›", "Barn 20 of 4 stalls›"]);
    await userEvent.click(within(list).getAllByRole("button")[1]!);
    expect(within(screen.getByRole("banner")).getByRole("heading", { name: "Barn 2" })).toBeInTheDocument();
    const stalls = await screen.findByRole("list", { name: "Stalls" });
    expect(within(stalls).getAllByRole("listitem")).toHaveLength(4);
    expect(within(stalls).getAllByText("Empty stall")).toHaveLength(4);
    expect(stalls.querySelector("img")?.getAttribute("src")).toBe("/icons/barn-stall.png");
    expect(screen.getByRole("heading", { name: "Feeding trough" })).toBeInTheDocument();
    expect(screen.getByText("Empty")).toBeInTheDocument();
    // ANIMAL-13: how feeding works, with the Ranching chance when it is known.
    expect(screen.getByText(/^Fill takes 1 feed and 1 energy\. A fed cow gives milk (\d+% of the time \(your Ranching chance\)|at your Ranching chance)\.$/)).toBeInTheDocument();
    await userEvent.click(within(screen.getByRole("banner")).getByRole("button", { name: "Back to Barns" }));
    expect(await screen.findByRole("list", { name: "Your barns" })).toBeInTheDocument();
  });

  it("one barn reads \"1 barn\"; loading and failures", async () => {
    server({ barns: 1 });
    render(<App />);
    await screen.findByRole("heading", { name: "Crossroads" });
    await userEvent.click(screen.getByRole("button", { name: /Go to Bramble Farm/ }));
    expect(await screen.findByText("1 barn")).toBeInTheDocument();

    const offline = vi.fn();
    server({ barnsFail: true });
    const list = render(<BarnsScreen onOpen={() => {}} onOffline={offline} />);
    expect(list.getByRole("status")).toHaveTextContent("Opening the barn doors…");
    await waitFor(() => expect(offline).toHaveBeenCalled());
    list.unmount();
    const one = render(<BarnScreen barn={1} onOffline={offline} />);
    expect(one.getByRole("status")).toHaveTextContent("Opening the barn doors…");
    expect(barnMenu(3).info.name).toBe("Barn 3");
  });
});
