import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Chicken, CoopView } from "@shared/types";
import App from "../src/App";
import { BuildingScreen, COOPS } from "../src/components/BarnsScreen";
import CarpenterScreen from "../src/components/CarpenterScreen";
import CowShop, { CHICKENS } from "../src/components/CowShop";
import { WALTER_SAYS } from "../src/carpenter";
import { ALL_ICONS } from "../src/icons";
import { categoryOf } from "../src/itemInfo";
import { coopMenu } from "../src/menus";
import { plotsOf } from "./helpers/fakePlots";

// Covers docs/design/animals.md (browser side): the barn pattern for coops and chickens.

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));
afterEach(() => vi.unstubAllGlobals());

const STATS = { energy: { current: 50, max: 100 }, health: { current: 10, max: 10 } };
const COST = (n: number) => ({ "oak-wood": 100 * 2 ** (n - 1), stone: 100 * 2 ** (n - 1), gold: 100 * 2 ** (n - 1) });
const hen = (id: string, name: string, more: Partial<Chicken> = {}): Chicken => ({ id, name, fed: false, gatheredToday: false, ...more });
const coop = (n: number, nests: (Chicken | null)[], trough = 0): CoopView => ({ coop: n, nests: [...nests, null, null, null, null].slice(0, 4), trough });

function server({ coops = [] as CoopView[], barns = 0, items = [] as { itemId: string; quantity: number }[], answers = {} as Record<string, () => Response> } = {}) {
  let list = coops;
  const posts: { url: string; body: unknown }[] = [];
  const fetch = vi.fn(async (url: string, init?: RequestInit) => {
    if (init?.method === "POST") posts.push({ url, body: init.body ? JSON.parse(String(init.body)) : undefined });
    const key = `${init?.method ?? "GET"} ${url}`;
    if (answers[key]) {
      const res = answers[key]!();
      const b = res.ok ? ((await res.clone().json()) as { coops?: CoopView[] }) : null;
      if (b?.coops) list = b.coops;
      return res;
    }
    if (url === "/api/v1/me") return Response.json({ signedIn: true });
    if (url === "/api/v1/me/character") return Response.json({ character: { userName: "SunnyPeach42", iconId: "fox", stats: STATS, date: { dayCount: 3, year: 1, month: "sprong", day: 4 } } });
    if (url === "/api/v1/me/farm") return Response.json({ farm: { name: "Bramble Farm", iconId: "cottage" } });
    if (url === "/api/v1/health") return Response.json({ ok: true, db: true });
    if (url === "/api/v1/me/inventory") return Response.json({ items });
    if (url === "/api/v1/me/plots") return Response.json(plotsOf([]));
    if (url === "/api/v1/me/mail") return Response.json({ letters: [] });
    if (url === "/api/v1/me/battle") return Response.json({ battle: null });
    if (url === "/api/v1/me/barns") return Response.json({ barns: Array.from({ length: barns }, (_, i) => ({ barn: i + 1, stalls: [null, null, null, null], trough: 0 })), nextCost: COST(barns + 1) });
    if (url === "/api/v1/me/coops") return Response.json({ coops: list, nextCost: COST(list.length + 1) });
    if (url === "/api/v1/me/dogs") return Response.json({ beds: [], nextCost: { "oak-wood": 50, gold: 50 } }); // docs/design/dogs.md
    throw new Error(`unexpected ${key}`);
  });
  vi.stubGlobal("fetch", fetch);
  return posts;
}

describe("ANIMAL-1: Walter builds coops", () => {
  it("a second card with its own cost; a confirm; his built line and a toast", async () => {
    const toast = vi.fn();
    const posts = server({
      barns: 2,
      items: [{ itemId: "oak-wood", quantity: 150 }, { itemId: "stone", quantity: 150 }, { itemId: "gold", quantity: 150 }],
      answers: { "POST /api/v1/me/coops": () => Response.json({ coops: [coop(1, [])], nextCost: COST(2), items: [{ itemId: "gold", quantity: 50 }] }, { status: 201 }) },
    });
    render(<CarpenterScreen onOffline={() => {}} onToast={toast} random={() => 0} />);
    expect(await screen.findByRole("heading", { name: "Build Barn 3" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Build Barn 3" })).toBeDisabled(); // 400 each
    expect(within(screen.getByRole("list", { name: "Coop cost" })).getAllByRole("listitem").map((li) => li.textContent)).toEqual([
      "100 Oak WoodYou have 150",
      "100 StoneYou have 150",
      "100 GoldYou have 150",
    ]);
    await userEvent.click(screen.getByRole("button", { name: "Build Coop 1" }));
    const sheet = screen.getByRole("dialog", { name: "Build Coop 1?" });
    expect(sheet).toHaveTextContent("Build Coop 1 for 100 Oak Wood, 100 Stone and 100 Gold?");
    await userEvent.click(within(sheet).getByRole("button", { name: "Build" }));
    expect(await screen.findByText(WALTER_SAYS.built)).toBeInTheDocument();
    expect(posts).toEqual([{ url: "/api/v1/me/coops", body: { coop: 1 } }]);
    expect(toast).toHaveBeenCalledWith({ icon: "/icons/menu-coops.png", text: "Coop 1 built" });
  });
});

describe("ANIMAL-4, ANIMAL-10, ANIMAL-12: Daisy sells chickens", () => {
  it("on her page under the cows; buying names where it went", async () => {
    const toast = vi.fn();
    server({
      coops: [coop(1, [])],
      items: [{ itemId: "gold", quantity: 150 }],
      answers: {
        "POST /api/v1/me/chickens": () =>
          Response.json({ coops: [coop(1, [hen("h1", "Nugget")])], nextCost: COST(2), items: [{ itemId: "gold", quantity: 50 }], chicken: { ...hen("h1", "Nugget"), coop: 1, nest: 1 } }, { status: 201 }),
      },
    });
    render(<CowShop kind={CHICKENS} onOffline={() => {}} onToast={toast} />);
    expect(await screen.findByRole("heading", { name: "Chickens" })).toBeInTheDocument();
    expect(screen.getByText("100 Gold · lives in your coop")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Buy a chicken" }));
    await userEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Buy" }));
    expect(await screen.findByTestId("chicken-says")).toHaveTextContent("Cluck-tastic choice! She's already fluffing up her nest. Give her a scratch behind the wattle for me!");
    expect(toast).toHaveBeenCalledWith({ icon: "/icons/animal-chicken.png", text: "Nugget moved into Coop 1" });
    expect(screen.getByRole("button", { name: "Buy a chicken" })).toBeDisabled();
  });

  it("no coop, full coops: greyed with why", async () => {
    server({ items: [{ itemId: "gold", quantity: 500 }] });
    const a = render(<CowShop kind={CHICKENS} onOffline={() => {}} />);
    expect(await a.findByTestId("chicken-says")).toHaveTextContent("Build a coop first. Walter McHammer builds them.");
    a.unmount();
    server({ coops: [coop(1, [hen("a", "Aaa"), hen("b", "Bbb"), hen("c", "Ccc"), hen("d", "Ddd")])], items: [{ itemId: "gold", quantity: 500 }] });
    render(<CowShop kind={CHICKENS} onOffline={() => {}} />);
    expect(await screen.findByTestId("chicken-says")).toHaveTextContent("Your coops are full.");
  });

  it("Daisy's page shows both", async () => {
    server({ coops: [coop(1, [])], barns: 1, items: [{ itemId: "gold", quantity: 300 }] });
    vi.mocked(fetch).mockImplementation(
      ((real) => async (url: string | URL | Request, init?: RequestInit) =>
        String(url) === "/api/v1/me/daisy" ? Response.json({ prices: [{ itemId: "egg", price: 10 }], stock: [] }) : real(url, init))(vi.mocked(fetch).getMockImplementation()!),
    );
    render(<App />);
    await screen.findByRole("heading", { name: "Crossroads" });
    await userEvent.click(screen.getByRole("button", { name: "Go to Peachyville" }));
    await userEvent.click(within(screen.getByRole("list", { name: "People" })).getByRole("button", { name: /Daisy McMoo/ }));
    expect(await screen.findByRole("heading", { name: "Cows" })).toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "Chickens" })).toBeInTheDocument();
  });
});

describe("ANIMAL-9: a coop with chickens", () => {
  const COOP = [coop(1, [hen("h1", "Nugget", { fed: true }), hen("h2", "Peep"), hen("h3", "Pip", { gatheredToday: true })]), coop(2, [])];

  it("nests, Gather all, the egg toast, the trough", async () => {
    const props = { onStats: vi.fn(), onItems: vi.fn(), onToast: vi.fn(), onOffline: vi.fn() };
    const posts = server({
      coops: COOP,
      answers: {
        "POST /api/v1/me/chickens/gatherings": () =>
          Response.json({
            coops: [coop(1, [hen("h1", "Nugget", { fed: true, gatheredToday: true }), hen("h2", "Peep", { gatheredToday: true }), hen("h3", "Pip", { gatheredToday: true })]), coop(2, [])],
            nextCost: COST(3),
            stats: STATS,
            items: [{ itemId: "egg", quantity: 1 }],
            gathered: [
              { chickenId: "h1", egg: true },
              { chickenId: "h2", egg: false },
            ],
          }),
        "POST /api/v1/me/coops/troughs": () => Response.json({ coops: [coop(1, COOP[0]!.nests, 1), coop(2, [])], nextCost: COST(3), stats: STATS, items: [] }),
      },
    });
    render(<BuildingScreen kind={COOPS} n={1} chance={53} {...props} />);
    const nests = await screen.findByRole("list", { name: "Nests" });
    expect(within(nests).getAllByRole("listitem").map((li) => li.textContent)).toEqual(["NuggetFed · ready to gather", "PeepNot fed last night", "PipGathered today", "Nest 4Empty nest"]);
    expect(nests.querySelector("img")?.getAttribute("src")).toBe("/icons/animal-chicken.png");
    await userEvent.click(screen.getByRole("button", { name: "Gather all (2 energy)" }));
    expect(await screen.findByText("1 of 2 chickens laid an egg.")).toBeInTheDocument();
    expect(posts[0]).toEqual({ url: "/api/v1/me/chickens/gatherings", body: { coop: 1 } });
    expect(props.onToast).toHaveBeenCalledWith({ icon: "/icons/item-egg.png", text: "+1 Egg" });
    await userEvent.click(screen.getByRole("button", { name: "Fill" }));
    expect(await screen.findByText("Full: the chickens eat tonight")).toBeInTheDocument();
    expect(posts[1]).toEqual({ url: "/api/v1/me/coops/troughs", body: { coop: 1 } });
    expect(screen.getByText("Fill takes 1 feed and 1 energy. A fed chicken lays an egg 53% of the time (your Ranching chance).")).toBeInTheDocument();
  });

  it("one chicken: Gather, Rename, Move", async () => {
    const posts = server({
      coops: COOP,
      answers: {
        "POST /api/v1/me/chickens/gatherings": () =>
          Response.json({ coops: COOP, nextCost: COST(3), stats: STATS, items: [{ itemId: "egg", quantity: 1 }], gathered: [{ chickenId: "h1", egg: true }] }),
        "POST /api/v1/me/chickens/names": () => Response.json({ coops: [coop(1, [hen("h1", "Sir Cluck", { fed: true }), hen("h2", "Peep"), hen("h3", "Pip", { gatheredToday: true })]), coop(2, [])], nextCost: COST(3) }),
        "POST /api/v1/me/chickens/moves": () => Response.json({ coops: [coop(1, [null, hen("h2", "Peep"), hen("h3", "Pip")]), coop(2, [hen("h1", "Sir Cluck")])], nextCost: COST(3) }),
      },
    });
    render(<BuildingScreen kind={COOPS} n={1} onOffline={() => {}} />);
    await userEvent.click(within(await screen.findByRole("list", { name: "Nests" })).getByRole("button", { name: /Nugget/ }));
    await userEvent.click(within(screen.getByRole("dialog", { name: "Nugget" })).getByRole("button", { name: "Gather (1 energy)" }));
    expect(await screen.findByText("An egg!")).toBeInTheDocument();
    expect(posts.at(-1)).toEqual({ url: "/api/v1/me/chickens/gatherings", body: { chickenId: "h1" } });
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await userEvent.click(within(screen.getByRole("list", { name: "Nests" })).getByRole("button", { name: /Nugget/ }));
    const box = within(screen.getByRole("dialog")).getByLabelText("Name");
    await userEvent.clear(box);
    await userEvent.type(box, "Sir Cluck");
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Save name" }));
    expect(await screen.findByText("Sir Cluck it is!")).toBeInTheDocument();
    expect(posts.at(-1)).toEqual({ url: "/api/v1/me/chickens/names", body: { chickenId: "h1", name: "Sir Cluck" } });
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Move to Coop 2" }));
    await waitFor(() => expect(posts.at(-1)).toEqual({ url: "/api/v1/me/chickens/moves", body: { chickenId: "h1", coop: 2 } }));
  });
});

describe("ANIMAL-3: coops on the farm", () => {
  it("the row after Barns once you have one; the list and a coop's page", async () => {
    server({ coops: [coop(1, [hen("h1", "Nugget")])], barns: 1 });
    render(<App />);
    await screen.findByRole("heading", { name: "Crossroads" });
    await userEvent.click(screen.getByRole("button", { name: /Go to Bramble Farm/ }));
    const farm = screen.getByRole("list", { name: "Farm" });
    await waitFor(() => expect(within(farm).getAllByRole("button").map((b) => b.querySelector(".font-bold")?.textContent)).toEqual(["Plots", "Barns", "Coops", "Sleep", "Mailbox"]));
    await userEvent.click(within(farm).getByRole("button", { name: /Coops/ }));
    const list = await screen.findByRole("list", { name: "Your coops" });
    expect(within(list).getByRole("button")).toHaveTextContent("Coop 11 of 4 nests");
    await userEvent.click(within(list).getByRole("button"));
    expect(within(screen.getByRole("banner")).getByRole("heading", { name: "Coop 1" })).toBeInTheDocument();
    expect(await screen.findByRole("list", { name: "Nests" })).toBeInTheDocument();
    await userEvent.click(within(screen.getByRole("banner")).getByRole("button", { name: "Back to Coops" }));
    expect(await screen.findByRole("list", { name: "Your coops" })).toBeInTheDocument();
  });

  it("pictures, the page name, and eggs in the Bag", () => {
    expect(ALL_ICONS).toEqual(expect.arrayContaining(["menu-coops", "animal-chicken", "item-egg", "coop-nest", "coop-trough", "coop-trough-full"]));
    expect(coopMenu(2).info.name).toBe("Coop 2");
    expect(categoryOf("egg")).toBe("animals");
  });
});
