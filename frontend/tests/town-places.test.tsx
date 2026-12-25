import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import App from "../src/App";
import TownPage, { VisitorContext, nextLine } from "../src/components/TownPage";
import MerchantScreen from "../src/components/MerchantScreen";
import { TOWN_BANNERS } from "../src/icons";
import { GILL_NETTER, PETUNIA_POTTS } from "../src/merchants";
import { TOWN_BIOS } from "../src/menus";
import { openPlace, openTab, townTiles } from "./helpers/nav";
import { fakeKennels } from "./helpers/fakeKennels";

// Covers docs/ux/town-screens.md TOWNUI-2, TOWNUI-6 to TOWNUI-8, docs/design/town.md TOWN-6 and the
// town's part of SHELL-14 and SHELL-16.

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));

const ANSWERS: Record<string, unknown> = {
  "/me": { signedIn: true },
  "/me/character": { character: { userName: "SunnyPeach42", iconId: "fox", date: { dayCount: 3, year: 1, month: "sprong", day: 4 }, stats: { energy: { current: 50, max: 100 }, health: { current: 10, max: 10 } } } },
  "/me/farm": { farm: { name: "Bramble Farm", iconId: "cottage" } },
  "/health": { ok: true, db: true },
  "/me/inventory": { items: [{ itemId: "trout", quantity: 3 }] },
  "/me/battle": { battle: null },
  "/me/plots": { plots: [], nextPrice: 250 },
  "/me/barns": { barns: [], nextCost: { "oak-wood": 100, stone: 100, gold: 100 } },
  "/me/coops": { coops: [], nextCost: { "oak-wood": 100, stone: 100, gold: 100 } },
  "/me/dogs": fakeKennels([]),
  "/me/workbench": { built: false, cost: { "oak-wood": 25, stone: 25, gold: 25 }, recipes: [] },
  "/me/kitchen": { built: false, cost: { "oak-wood": 50, stone: 50, gold: 50 }, recipes: [] },
  "/me/aquarium": { built: false, cost: { "oak-wood": 5, glass: 5, gold: 500 }, capacity: 10, fish: [] },
  "/me/bonfire": { built: false, cost: { "oak-wood": 25, gold: 25 } },
  "/me/smelters": { smelters: [], nextCost: { stone: 50, gold: 50 } },
  "/me/creameries": { creameries: [], nextCost: { "oak-wood": 50, stone: 50, gold: 50 } },
  "/me/alchemy": { stands: [], nextCost: { glass: 5, stone: 25, gold: 250 } },
  "/me/magic-table": { built: false, cost: { "oak-wood": 25, paper: 5, gold: 500 }, recipes: [] },
  "/me/mail": { letters: [] },
  "/me/guilds": { guilds: [] },
  "/me/jobs": { jobs: [], hearts: [] },
  "/community": { week: { itemId: "stone", goal: 20, total: 5, tier: 1, reached: false, afterMiss: false, endsAt: 9e15 }, leaders: [], you: { given: 0, place: null } },
  "/me/community": { week: { itemId: "stone", goal: 20, total: 5, tier: 1, reached: false, afterMiss: false, endsAt: 9e15 }, leaders: [], you: { given: 0, place: null } },
  "/blessing": { month: 12, blessing: null },
};
const SHOPS = ["gill", "rocky", "petunia", "walter", "marnie", "daisy"];

function server() {
  const fetch = vi.fn(async (url: string) => {
    const at = url.replace("/api/v1", "").replace(/\?.*/, "");
    if (at === "/me/field") return Response.json({ slots: [], plot: 1 });
    if (at in ANSWERS) return Response.json(ANSWERS[at]);
    if (SHOPS.some((s) => at === `/me/${s}`)) return Response.json({ prices: [{ itemId: "trout", price: 5 }], stock: [{ itemId: "milk-feed", price: 1 }] });
    throw new Error(`unexpected ${url}`);
  });
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

async function atStart() {
  const fetch = server();
  render(<App />);
  await screen.findByRole("heading", { name: "Todos" });
  return fetch;
}
const tabs = () => screen.getAllByRole("tab").map((t) => t.textContent);

const PLACES: [string, string, string[], keyof typeof TOWN_BANNERS, string][] = [
  ["Off the Hook", "gill", ["Buy", "Talk"], "gill", "Gill Netter"],
  ["Rock Bottom", "rocky", ["Buy", "Talk"], "rocky", "Rocky Rhodes"],
  ["Seed You Later", "petunia", ["Buy", "Talk"], "petunia", "Petunia Potts"],
  ["Bone to Pick", "marnie", ["Buy", "Talk"], "marnie", "Marnie Trinkett"],
  ["All Together Now", "bonnie", ["Goal", "Talk"], "community", "Bonnie Fyde"],
  ["Nailed It", "walter", ["Buy", "Talk"], "walter", "Walter Wall"],
  ["Brewitched", "brewce", ["Buy", "Talk"], "brewce", "Brewce Charmwell"],
  ["The Moo-tique", "daisy", ["Buy", "Talk"], "daisy", "Daisy Grazer"],
  ["The Lucky Peach", "lola", ["Games", "Talk"], "lola", "Lola Stakes"],
  ["Join the Club", "buddy", ["Guilds", "Talk"], "guilds", "Buddy Upp"],
  ["Shelf Help", "paige", [], "library", "Paige Turner"],
];

describe("SHELL-14: the Town tiles are storefronts", () => {
  it("each place's own, and the News Board's picture", async () => {
    await atStart();
    const src = (await townTiles()).map((t) => t.querySelector("img")!.getAttribute("src"));
    expect(src).toEqual([...PLACES.map(([, person]) => `/icons/shop-${person}.png`), "/icons/menu-news-board.png"]);
  });
});

describe("TOWNUI-2, TOWNUI-6, TOWNUI-7, SHELL-16: every place", () => {
  it.each(PLACES)("%s: its banner, you and the person face to face, its tabs, and their bio in Talk", async (place, person, names, banner, fullName) => {
    await atStart();
    await openPlace(new RegExp(`^${place}`));
    const card = await screen.findByTestId("person-card");
    expect(screen.getByTestId("location-banner").querySelector("img")!.getAttribute("src")).toBe(TOWN_BANNERS[banner]);
    // You on the left, them on the right, the same size, both mirrored to face each other.
    const [you, them] = Array.from(card.querySelectorAll("img"));
    expect(you!.getAttribute("src")).toBe("/icons/character-fox.png");
    expect(them!.getAttribute("src")).toBe(`/icons/person-${person}.png`);
    for (const img of [you!, them!]) expect(img.className).toContain("-scale-x-100");
    expect(you!.getAttribute("width")).toBe(them!.getAttribute("width"));
    expect(card).toHaveTextContent("SunnyPeach42");
    expect(card).toHaveTextContent(fullName);

    if (names.length === 0) {
      expect(screen.queryByRole("tab")).not.toBeInTheDocument(); // LIBUI-1: no talking in the library
      return;
    }
    expect(tabs()).toEqual(names);
    expect(screen.getAllByRole("tab")[0]).toHaveAttribute("aria-selected", "true"); // opens on the first
    for (const t of screen.getAllByRole("tab")) expect(t.className).toContain("min-h-11");
    expect(screen.queryByText(TOWN_BIOS[person]!)).not.toBeVisible();
    await openTab("Talk");
    expect(screen.getByText(TOWN_BIOS[person]!)).toBeVisible();
    expect(screen.getByTestId("person-card")).toBeVisible(); // stays on every tab
  });

  it("the News Board has its banner, but no person", async () => {
    await atStart();
    await openPlace(/^News Board/);
    expect(await screen.findByText(/no blessing this month/)).toBeInTheDocument();
    expect(screen.getByTestId("location-banner").querySelector("img")!.getAttribute("src")).toBe(TOWN_BANNERS.news);
    expect(screen.queryByTestId("person-card")).not.toBeInTheDocument();
  });

  it("leaving and coming back opens the first tab again", async () => {
    await atStart();
    await openPlace(/^Off the Hook/);
    await openTab("Talk");
    await openPlace(/^Join the Club/);
    expect(await screen.findByRole("tab", { name: "Guilds" })).toHaveAttribute("aria-selected", "true");
    await openPlace(/^Off the Hook/);
    expect(screen.getByRole("tab", { name: "Buy" })).toHaveAttribute("aria-selected", "true");
  });

  it("changing tab keeps what they last said", async () => {
    await atStart();
    await openPlace(/^Off the Hook/);
    await openTab("Talk");
    await userEvent.click(screen.getByRole("button", { name: "Talk" }));
    const said = screen.getByTestId("merchant-says").textContent;
    await openTab("Buy");
    expect(screen.getByTestId("merchant-says")).toHaveTextContent(said!);
  });
});

describe("TOWNUI-8, TOWN-6: Talk", () => {
  it("each tap is another of their greetings, never the one showing, and asks the server nothing", async () => {
    server();
    render(<MerchantScreen merchant={GILL_NETTER} onOffline={() => {}} random={() => 0} />);
    await waitFor(() => expect(screen.queryByRole("list", { name: "Loading" })).not.toBeInTheDocument());
    await openTab("Talk");
    const asked = vi.mocked(fetch).mock.calls.length;
    let last = screen.getByTestId("merchant-says").textContent!;
    for (let i = 0; i < 6; i++) {
      await userEvent.click(screen.getByRole("button", { name: "Talk" }));
      const now = screen.getByTestId("merchant-says").textContent!;
      expect(now).not.toBe(last);
      expect(GILL_NETTER.greetings).toContain(now);
      last = now;
    }
    expect(vi.mocked(fetch).mock.calls.length).toBe(asked);
  });

  it("nextLine never repeats, and copes with one line or none", () => {
    expect(nextLine(["a", "b", "c"], "a", () => 0)).toBe("b");
    expect(nextLine(["a", "b", "c"], "a", () => 0.99)).toBe("c");
    expect(nextLine(["a"], "a", () => 0)).toBe("a");
    expect(nextLine([], "a", () => 0)).toBe("a");
  });

  it("Petunia's Winter line joins in, only in Winter", async () => {
    server();
    const seen = new Set<string>();
    const { unmount } = render(<MerchantScreen merchant={PETUNIA_POTTS} month="winturr" onOffline={() => {}} random={() => 0.99} />);
    await openTab("Talk");
    for (let i = 0; i < 4; i++) {
      seen.add(screen.getByTestId("merchant-says").textContent!);
      await userEvent.click(screen.getByRole("button", { name: "Talk" }));
    }
    expect(seen).toContain(PETUNIA_POTTS.winturr);
    expect(seen.size).toBeGreaterThan(1);
    unmount();
    render(<MerchantScreen merchant={PETUNIA_POTTS} month="sprong" onOffline={() => {}} random={() => 0.99} />);
    await openTab("Talk");
    for (let i = 0; i < 4; i++) {
      expect(screen.getByTestId("merchant-says").textContent).not.toBe(PETUNIA_POTTS.winturr);
      await userEvent.click(screen.getByRole("button", { name: "Talk" }));
    }
    await act(async () => {});
  });

  it("without a player yet, only the townsperson shows", () => {
    render(
      <VisitorContext.Provider value={null}>
        <TownPage person="gill" name="Gill Netter" line="Buys anything with fins" says="Ahoy!" testId="says" lines={["Ahoy!"]} onTalk={() => {}} tabs={[{ name: "Buy", content: "things" }]} />
      </VisitorContext.Provider>,
    );
    expect(within(screen.getByTestId("person-card")).getAllByRole("img")).toHaveLength(1);
  });
});
