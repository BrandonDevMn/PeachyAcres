import type { InventoryItem } from "@shared/items";
import type { OwnedTool } from "@shared/tools";
import { ownedTools } from "@shared/tools";
import type { Battle } from "@shared/types";
import { pondFor } from "@shared/ponds";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import App from "../src/App";
import { fishingAt } from "../src/activities";
import ActivityScreen from "../src/components/ActivityScreen";
import { BARNS, ConsolidatedBuildingsScreen } from "../src/components/BarnsScreen";
import BattleScreen from "../src/components/BattleScreen";
import { DogsScreen } from "../src/components/DogScreens";
import InventoryGrid from "../src/components/InventoryGrid";
import PlotsScreen from "../src/components/PlotsScreen";
import { fakeKennels } from "./helpers/fakeKennels";

// Covers docs/design/skills.md SKILL-12 to SKILL-14 on screen, and docs/ux: ACT-5, ACT-6, ACT-10, BAG-4,
// FARMUI-4, DOGUI-2, BATTLEUI-3. The rules themselves are in backend/tests/routes/tool-wear.test.ts.

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));

const STATS = { energy: { current: 100, max: 100 }, health: { current: 10, max: 10 } };
const tool = (itemId: OwnedTool["itemId"], usesLeft: number, more: Partial<OwnedTool> = {}): OwnedTool => ({ itemId, id: `${itemId}-${usesLeft}`, usesLeft, count: 1, inUse: false, ...more });
const stacks = (tools: OwnedTool[]) =>
  Object.entries(tools.reduce<Record<string, number>>((n, t) => ({ ...n, [t.itemId]: (n[t.itemId] ?? 0) + t.count }), {})).map(([itemId, quantity]) => ({ itemId, quantity })) as InventoryItem[];

/** A server that knows these tools and lets one be picked; `more` answers the rest. */
function server(start: OwnedTool[], more: Record<string, () => unknown> = {}) {
  let tools = start;
  const posts: { path: string; body: unknown }[] = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    const path = url.replace("/api/v1/me", "").split("?")[0]!;
    if (init?.method === "POST") posts.push({ path, body: init.body ? JSON.parse(String(init.body)) : undefined });
    if (path === "/inventory") return Response.json({ items: stacks(tools), tools });
    if (path === "/tools/picks") {
      const { itemId, toolId } = posts.at(-1)!.body as { itemId: string; toolId: string | null };
      tools = tools.map((t) => ({ ...t, inUse: t.itemId === itemId && t.id === toolId }));
      return Response.json({ tools });
    }
    if (path in more) {
      const answer = more[path]!();
      return answer instanceof Response ? answer : Response.json(answer);
    }
    throw new Error(`unexpected ${url}`);
  }));
  return posts;
}
const pond = (props = {}) => {
  const spies = { onOffline: vi.fn(), onGo: vi.fn(), onStats: vi.fn() };
  render(<ActivityScreen activity={fishingAt(pondFor("sprong"))} stats={STATS} onRefresh={() => {}} {...spies} {...props} />);
  return spies;
};
const card = (name: RegExp) => screen.findByRole("button", { name });

describe("SKILL-13: which tools there are, and which is in use", () => {
  it("best tier first, the most used first within one, new ones together; with no pick, the best", () => {
    const list = ownedTools(
      [{ itemId: "axe", quantity: 3 }, { itemId: "iron-axe", quantity: 1 }, { itemId: "trout", quantity: 9 }],
      [{ id: "b", itemId: "axe", usesLeft: 60 }, { id: "a", itemId: "axe", usesLeft: 5 }],
    );
    expect(list.map((t) => [t.itemId, t.id, t.usesLeft, t.count, t.inUse])).toEqual([["iron-axe", null, 200, 1, true], ["axe", "a", 5, 1, false], ["axe", "b", 60, 1, false], ["axe", null, 100, 1, false]]);
  });

  it("a pick of nothing, or of a tool that's gone, leaves none in use", () => {
    for (const itemId of [null, "gold-axe"]) expect(ownedTools([{ itemId: "axe", quantity: 1 }], [], [{ kind: "axe", itemId, toolId: null }]).some((t) => t.inUse)).toBe(false);
  });
});

describe("ACT-5, ACT-10: Currently using, and Your tools", () => {
  it("shows the uses left, and tapping another puts it in use", async () => {
    const posts = server([tool("diamond-fishing-pole", 142, { inUse: true }), tool("fishing-pole", 100, { id: null, count: 2 })]);
    pond();
    await userEvent.click(await card(/Diamond Fishing pole142 of 300 uses left/));
    const list = screen.getByRole("dialog", { name: "Your tools" });
    expect(within(list).getAllByRole("listitem").map((r) => r.textContent)).toEqual(["Diamond Fishing pole142 of 300 uses leftIn use", "Wooden Fishing pole ×2100 of 100 uses left"]);
    await userEvent.click(within(list).getByRole("button", { name: /Wooden Fishing pole/ }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(posts).toEqual([{ path: "/tools/picks", body: { itemId: "fishing-pole", toolId: null } }]);
    expect(await card(/^Wooden Fishing pole/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Cast your line/ })).toHaveTextContent("10 energy");
  });

  it("the one in use just closes; a refusal shows the server's words; a lost connection goes offline", async () => {
    let answer = (): Response | Promise<Response> => Response.json({ error: { code: "not_found", message: "You don't have that tool." } }, { status: 404 });
    const tools = [tool("iron-fishing-pole", 9, { inUse: true }), tool("fishing-pole", 100)];
    const fetched = vi.fn(async (url: string) => (url.endsWith("/picks") ? answer() : Response.json({ items: stacks(tools), tools })));
    vi.stubGlobal("fetch", fetched);
    const { onOffline } = pond();
    await userEvent.click(await card(/^Iron Fishing pole/));
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: /Wooden Fishing pole/ }));
    expect(await screen.findByText("You don't have that tool.")).toBeInTheDocument();
    answer = () => Promise.reject(new Error("down"));
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: /Wooden Fishing pole/ }));
    await waitFor(() => expect(onOffline).toHaveBeenCalled());
  });

  it("ACT-6: some, but none in use: says to pick one, with a way to", async () => {
    server([tool("fishing-pole", 30)]);
    pond();
    expect(await screen.findByText("Pick a fishing pole to use.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Cast your line/ })).toBeDisabled();
    expect(screen.getByRole("button", { name: /^No fishing pole in useTap to pick one/ })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Your tools" }));
    await userEvent.click(within(screen.getByRole("dialog", { name: "Your tools" })).getByRole("button", { name: /30 of 100/ }));
    await waitFor(() => expect(screen.getByRole("button", { name: /Cast your line/ })).toBeEnabled());
  });

  it("with none, the popup says where to get one", async () => {
    server([]);
    pond();
    await userEvent.click(await card(/^No fishing pole/));
    expect(within(screen.getByRole("dialog", { name: "Your tools" })).getByText(/Gill Netter gives your first one free/)).toBeInTheDocument();
  });
});

describe("SKILL-14, FARMUI-4: the labels count what the tool covers", () => {
  const plots = { plots: [{ plot: 1, ripe: 6, thirsty: 4, growing: 4, empty: 0 }], nextPrice: 250 };
  const slots = Array.from({ length: 10 }, (_, i) => ({ slot: i + 1, crop: "strawberry", wateredDays: i < 6 ? 10 : 2, wateredToday: false, ripe: i < 6 }));
  const show = async (tools: OwnedTool[], energy = 100) => {
    server(tools, { "/plots": () => plots, "/field": () => ({ slots, plot: 1 }) });
    render(<PlotsScreen gold={0} items={stacks(tools)} date={{ dayCount: 5, year: 1, month: "sprong", day: 6 }} energy={energy} onOffline={() => {}} />);
    await screen.findByRole("list", { name: "Field" });
  };

  it("Plots: Water all and Harvest all, and the can's card", async () => {
    await show([tool("diamond-watering-can", 3, { inUse: true })]);
    expect(await card(/^Water all · 3 of 4 crops · 3 energy/)).toBeEnabled();
    expect(await card(/^Harvest all · 3 of 6 crops · 3 energy/)).toBeEnabled();
    expect(await card(/^Diamond Watering can3 of 300/)).toBeInTheDocument();
  });

  it("Plots: no energy, no can, or none picked", async () => {
    await show([tool("watering-can", 50, { inUse: true })], 0);
    expect(await card(/^Harvest all · Need 1 more energy/)).toBeDisabled();
  });
  it.each([[[], "Need watering can"], [[tool("watering-can", 50)], "Pick a watering can"]] as const)("Plots with %o: %s", async (tools, why) => {
    await show([...tools]);
    for (const name of ["Water all", "Harvest all"]) expect(await screen.findByRole("button", { name: `${name} · ${why}` })).toBeDisabled();
  });

  const cow = (id: string) => ({ id, name: id, fed: true, milkedToday: false });
  it.each([[[tool("milk-pail", 2, { inUse: true })], /^Milk all · 2 of 3 cows/], [[tool("milk-pail", 2)], /^Milk all · Pick a milk pail/]] as const)("Barns with %o", async (tools, label) => {
    server([...tools], { "/barns": () => ({ barns: [{ barn: 1, trough: 0, stalls: [cow("a"), cow("b"), cow("c"), null] }] }) });
    render(<ConsolidatedBuildingsScreen kind={BARNS} stats={STATS} items={null} onOffline={() => {}} onWalter={() => {}} />);
    const { getInventory } = await import("../src/api");
    await act(async () => { await getInventory(); });
    expect(await card(label)).toBeInTheDocument();
  });

  const dog = (id: string, fed = true) => ({ id, name: `Dog ${id}`, coat: "blenheim" as const, wentToday: false, fed, trough: 1 as const });
  it.each([
    [[tool("milk-pail", 2, { inUse: true })], 100, "Send all · 2 of 3 dogs · 10 energy"],
    [[tool("milk-pail", 90, { inUse: true })], 7, "Send all · 1 of 3 dogs · 5 energy"],
    [[tool("milk-pail", 90, { inUse: true })], 3, "Send all · Need 2 more energy"],
    [[tool("milk-pail", 90)], 100, "Send all · Pick a milk pail"],
  ] as const)("DOGUI-2, DOGUI-3: Kennels with %o and %s energy", async (tools, energy, label) => {
    server([...tools], { "/dogs": () => fakeKennels([dog("1"), dog("2", false), dog("3", false)]) });
    const { getInventory } = await import("../src/api");
    await getInventory();
    render(<DogsScreen stats={{ ...STATS, energy: { current: energy, max: 100 } }} items={stacks([...tools])} onStats={() => {}} onOffline={() => {}} />);
    const button = await screen.findByRole("button", { name: label });
    if (label.includes(" of ")) {
      await waitFor(() => expect(button).toBeEnabled());
      await userEvent.click(button);
      expect(screen.getByRole("dialog")).toHaveTextContent(energy === 100 ? "Send 2 of 3 dogs for 10 energy? 1 wasn't fed" : "Send 1 of 3 dogs for 5 energy?");
    } else expect(button).toBeDisabled();
  });
});

describe("BATTLEUI-3, ACT-10: Swords in a battle", () => {
  it("none in use: Attack waits, Run works, and picking one turns Attack on with no turn sent", async () => {
    const battle: Battle = { id: "b1", enemy: "sasquatch", placeId: "blossomwood-grove", enemyHp: 6, enemyHpMax: 6, turn: 0, status: "active" };
    const posts = server([tool("stone-sword", 12)]);
    render(<BattleScreen battle={battle} player={{ userName: "Wren", iconId: "fox", stats: STATS }} onStats={() => {}} onDone={() => {}} onOffline={() => {}} />);
    expect(await screen.findByText("Pick a sword to use. You can still run.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Attack" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Run" })).toBeEnabled();
    await userEvent.click(screen.getByRole("button", { name: /^No sword in use/ }));
    await userEvent.click(within(screen.getByRole("dialog", { name: "Your tools" })).getByRole("button", { name: /Stone Sword/ }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Attack" })).toBeEnabled());
    expect(posts.map((p) => p.path)).toEqual(["/tools/picks"]);
  });
});

describe("BAG-4: a tool in the Bag", () => {
  it("one tile with the count, and each one's uses in its sheet", async () => {
    server([tool("diamond-pickaxe", 8), tool("diamond-pickaxe", 120, { inUse: true }), tool("diamond-pickaxe", 300, { id: null })]);
    render(<InventoryGrid onOffline={() => {}} />);
    await userEvent.click(await card(/^Diamond Pickaxe, 3/));
    expect(within(screen.getByRole("list", { name: "Each one" })).getAllByRole("listitem").map((r) => r.textContent)).toEqual(["8 of 300 uses left", "120 of 300 uses leftIn use", "300 of 300 uses left"]);
  });
});

describe("SKILL-12: a tool that breaks", () => {
  it("says so on a toast, wherever you are, and the Bag is read again", async () => {
    const { apiFetch } = await import("../src/api");
    let reads = 0;
    vi.stubGlobal("fetch", vi.fn(async (url: string) => {
      const path = url.replace("/api/v1", "");
      if (path === "/me/tools/picks") return Response.json({ tools: [], broke: "iron-pickaxe" });
      if (path === "/me/inventory") return reads++, Response.json({ items: [], tools: [] });
      if (path === "/me") return Response.json({ signedIn: true });
      if (path === "/me/character") return Response.json({ character: { userName: "Wren", iconId: "fox", date: { dayCount: 0, year: 1, month: "sprong", day: 1 }, stats: STATS } });
      if (path === "/me/farm") return Response.json({ farm: { name: "Bramble Farm", iconId: "cottage" } });
      if (path === "/health") return Response.json({ ok: true, db: true });
      throw new Error("not needed");
    }));
    render(<App />);
    await screen.findByRole("heading", { name: "Welcome" });
    await waitFor(() => expect(reads).toBeGreaterThan(0));
    const before = reads;
    await act(async () => { await apiFetch("/me/tools/picks", { method: "POST" }); });
    expect(await screen.findByText("Your Iron Pickaxe broke.")).toBeInTheDocument();
    await waitFor(() => expect(reads).toBe(before + 1));
  });
});
