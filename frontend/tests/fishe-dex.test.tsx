import { FISHE_DEX, FISH_SETS, RARITIES, type FishId, numberText } from "@shared/fish";
import { type ItemId, itemName } from "@shared/items";
import { POND } from "@shared/ponds";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../src/App";
import { type ActResult, fishingAt } from "../src/activities";
import { apiFetch, castLine } from "../src/api";
import ActivityScreen, { AUTO_BIG_CATCH_MS, AUTO_GAP_MS, CALM_FIRST_FISH_MS, CALM_MS, FIRST_FISH_MS, FLIP_MS, MOTION_MS } from "../src/components/ActivityScreen";
import FisheDexScreen, { FirstFish } from "../src/components/FisheDexScreen";
import { SHEET_CLOSE_MS } from "../src/components/Sheet";
import { FIRST_FISH_EVENT, showFirst } from "../src/fisheDex";
import { forgetKnown, known, remember } from "../src/known";
import { lineFor } from "../src/wiki/lines";
import { fakePlayerServer } from "./helpers/fakePlayer";
import { openPlace } from "./helpers/nav";
import { setOn } from "../src/switches";

// Covers docs/ux/fishe-dex.md (DEX) and docs/ux/fishing.md FISHUI-4: the Fishe-dex.

const answers = (had: FishId[] | null) => vi.stubGlobal("fetch", vi.fn(async () => (had ? Response.json({ had }) : new Response(null, { status: 500 }))));
beforeEach(() => forgetKnown());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  document.documentElement.classList.remove("calm");
});
const tile = (fish: FishId) => screen.getByRole("button", { name: new RegExp(`^Number ${numberText(fish)},`) });
const names = (where: HTMLElement) => within(where).getAllByRole("button").map((b) => b.getAttribute("aria-label"));

async function page(had: FishId[], month: "sprong" | "winturr" = "sprong") {
  answers(had);
  render(<FisheDexScreen month={month} onOffline={() => {}} />);
  await screen.findByText(`${had.length} of 105`);
}

describe("DEX-1: the page", () => {
  it("is a tile under You after the Bag, opens with what's known, and refreshes", async () => {
    fakePlayerServer();
    const base = globalThis.fetch;
    vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => (url === "/api/v1/me/fish" ? Response.json({ had: ["trout"] }) : base(url, init))));
    render(<App />);
    await openPlace("Fishe-dex");
    expect(await screen.findByRole("heading", { level: 1, name: "Fishe-dex" })).toBeInTheDocument();
    expect(document.querySelector('img[src="/farm/fishe-dex-banner.webp"]')).toBeInTheDocument(); // SHELL-16
    expect(await screen.findByText("1 of 105")).toBeInTheDocument();
    expect(screen.getByRole("progressbar", { name: "Fish found" })).toHaveAttribute("aria-valuenow", "1");
  });
  it("SHELL-10: shows what it knew at once, then the server's answer", async () => {
    remember("fish", ["trout"]);
    answers(["trout", "aurora-ray"]);
    render(<FisheDexScreen month="sprong" onOffline={() => {}} />);
    expect(screen.getByText("1 of 105")).toBeInTheDocument();
    expect(await screen.findByText("2 of 105")).toBeInTheDocument();
  });
  it("says it's loading before the first read; a failed one goes offline", async () => {
    answers(null);
    const onOffline = vi.fn();
    render(<FisheDexScreen month="sprong" onOffline={onOffline} />);
    expect(screen.getByText("Loading…")).toBeInTheDocument();
    await waitFor(() => expect(onOffline).toHaveBeenCalled());
  });
});

describe("DEX-2, DEX-3: the sets", () => {
  it("five in order, each with its count and its fish by number", async () => {
    await page(["trout", "aurora-ray", "lanternfin"]);
    const sets = ["Core", "Spring", "Summer", "Fall", "Winter"].map((name) => screen.getByRole("region", { name }));
    expect(screen.getAllByRole("heading").map((h) => h.textContent)).toEqual(["Core", "Spring", "Summer", "Fall", "Winter"]);
    expect(sets.map((s) => within(s).getByText(/ of 21$/).textContent)).toEqual(["2 of 21", "0 of 21", "0 of 21", "0 of 21", "1 of 21"]);
    for (const s of sets) {
      const numbers = names(s).map((n) => Number(n!.slice(7, 10)));
      expect(numbers).toHaveLength(21);
      expect(numbers).toEqual([...numbers].sort((a, b) => a - b));
    }
    expect(sets[0]!.querySelector("ul")!.className).toContain("grid-cols-4");
  });
  it("one had shows its picture and name; one not had is a dark shape that keeps its name to itself", async () => {
    await page(["trout"]);
    expect(tile("trout")).toHaveAccessibleName(`Number ${numberText("trout")}, Trout`);
    expect(tile("trout")).toHaveTextContent("Trout");
    expect(tile("trout").querySelector("img")).not.toHaveClass("dex-shape");
    const other = tile("puddle-perch");
    expect(other).toHaveAccessibleName(`Number ${numberText("puddle-perch")}, not found yet`);
    expect(other).toHaveTextContent(/^\d{3}\?\?\?$/);
    expect(other.querySelector("img")).toHaveClass("dex-shape");
    expect(document.body.textContent).not.toContain("Puddle Perch");
  });
});

describe("DEX-4: which ones show", () => {
  const press = (name: string) => userEvent.click(screen.getByRole("button", { name }));
  it("Missing leaves out the ones had; In the pond now is Core and this season's", async () => {
    await page(["trout"], "winturr");
    await press("Missing");
    expect(names(screen.getByRole("region", { name: "Core" }))).toHaveLength(20);
    expect(within(screen.getByRole("region", { name: "Core" })).getByText("1 of 21")).toBeInTheDocument();
    await press("In the pond now");
    expect(screen.getAllByRole("heading").map((h) => h.textContent)).toEqual(["Core", "Winter"]);
    await press("All");
    expect(screen.getAllByRole("heading")).toHaveLength(5);
  });
  it("with every fish had, Missing says so", async () => {
    await page([...FISHE_DEX]);
    await press("Missing");
    expect(screen.getByText("You've found every fish there is!")).toBeInTheDocument();
  });
});

describe("DEX-5: an entry", () => {
  it("one had: number, name, line, rarity, set and what Gill pays", async () => {
    await page(["aurora-ray"]);
    await userEvent.click(tile("aurora-ray"));
    const d = screen.getByRole("dialog", { name: "Aurora Ray" });
    for (const text of [`No. ${numberText("aurora-ray")}`, lineFor("item:aurora-ray")!, "Mythic", "Winter"]) expect(within(d).getByText(text)).toBeInTheDocument();
    expect(d).toHaveTextContent(/Gill pays[\d,]+ Peachies/);
  });
  it("one not had: only its shape, number, rarity and when it's in the pond", async () => {
    await page([]);
    await userEvent.click(tile("aurora-ray"));
    const d = screen.getByRole("dialog", { name: "???" });
    expect(d).toHaveTextContent("RarityMythic");
    expect(d).toHaveTextContent("In the pondOnly in Winter");
    expect(d).not.toHaveTextContent(/Aurora|Gill/);
    expect(d.querySelector("img")).toHaveClass("dex-shape");
    await userEvent.click(within(d).getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await userEvent.click(tile("trout"));
    expect(screen.getByRole("dialog")).toHaveTextContent("In the pondAll year");
  });
  it("the arrows go through the ones showing, and stop at the ends", async () => {
    const core = FISHE_DEX.filter((f) => RARITIES.some((r) => (FISH_SETS.core[r] as readonly string[]).includes(f)));
    await page([...FISHE_DEX]);
    await userEvent.click(tile(core[0]!));
    const [before, next] = [screen.getByRole("button", { name: "The one before" }), screen.getByRole("button", { name: "The next one" })];
    expect(before).toBeDisabled();
    await userEvent.click(next);
    expect(screen.getByRole("dialog", { name: itemName(core[1]!) })).toBeInTheDocument();
    await userEvent.click(before);
    expect(screen.getByRole("dialog", { name: itemName(core[0]!) })).toBeInTheDocument();
  });
});

describe("DEX-6: the first of a fish", () => {
  it("its shape fills with color; its number, name, rarity and line; only Close closes it", async () => {
    const onClosed = vi.fn();
    render(<FirstFish fish="aurora-ray" onClosed={onClosed} />);
    const d = screen.getByRole("dialog", { name: "Aurora Ray" });
    for (const text of [`No. ${numberText("aurora-ray")}`, "Added to your Fishe-dex!", "Mythic", lineFor("item:aurora-ray")!]) expect(within(d).getByText(text)).toBeInTheDocument();
    const [shape, full] = [...screen.getByTestId("first-fish").querySelectorAll("img")];
    expect(shape).toHaveClass("dex-shape");
    expect(full!.parentElement).toHaveClass("dex-fill");
    fireEvent.click(screen.getByTestId("dialog-backdrop"));
    await new Promise((r) => setTimeout(r, SHEET_CLOSE_MS + 50));
    expect(onClosed).not.toHaveBeenCalled();
    await userEvent.click(within(d).getByRole("button", { name: "Close" }));
    await waitFor(() => expect(onClosed).toHaveBeenCalled());
  });

  it("one from a guild or a dog shows at once, on any page, one after another, and fills its slot", async () => {
    remember("fish", ["trout"]);
    fakePlayerServer();
    const base = globalThis.fetch;
    vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => (url === "/api/v1/me/fish" ? Response.json({ had: ["trout"] }) : init?.method === "POST" ? Response.json({ newFish: ["aurora-ray", "lanternfin"] }) : base(url, init))));
    render(<App />);
    await screen.findByRole("button", { name: "Open The Crossroads" });
    await act(async () => void (await apiFetch("/me/guilds/chest", { method: "POST" })));
    expect(await screen.findByRole("dialog", { name: "Aurora Ray" })).toBeInTheDocument();
    expect(known("fish")).toEqual(["trout", "aurora-ray", "lanternfin"]);
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    await userEvent.click(within(await screen.findByRole("dialog", { name: "Lanternfin" })).getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("DEX-7: fish that are just there bring no pop-up", async () => {
    const heard = vi.fn();
    window.addEventListener(FIRST_FISH_EVENT, heard);
    await page(["aurora-ray"]);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(heard).not.toHaveBeenCalled();
    window.removeEventListener(FIRST_FISH_EVENT, heard);
  });

  it("a cast's first fills its slot with the answer, and leaves the pop-up to its card", async () => {
    remember("fish", []);
    const heard = vi.fn();
    window.addEventListener(FIRST_FISH_EVENT, heard);
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ catch: { itemId: "trout", quantity: 1 }, first: true })));
    await castLine(POND.id);
    await waitFor(() => expect(known("fish")).toEqual(["trout"]));
    expect(heard).not.toHaveBeenCalled();
    window.removeEventListener(FIRST_FISH_EVENT, heard);
  });
});

describe("DEX-6, FISHUI-4: at the pond", () => {
  const stats = { energy: { current: 100, max: 100 }, health: { current: 10, max: 10 } };
  const heard = vi.fn();
  const listen = (e: Event) => heard((e as CustomEvent).detail);
  beforeEach(() => {
    heard.mockClear();
    vi.useFakeTimers();
    window.addEventListener(FIRST_FISH_EVENT, listen);
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ items: [{ itemId: "fishing-pole", quantity: 1 }] })));
  });
  afterEach(() => window.removeEventListener(FIRST_FISH_EVENT, listen));
  const pass = async (ms: number) => {
    for (let t = 0; t < ms; t += 50) await act(() => vi.advanceTimersByTimeAsync(50));
  };
  function pond(...firsts: boolean[]) {
    let n = 0;
    const cast = vi.fn(async (): Promise<ActResult> => ({ kind: "done", finds: [{ itemId: "aurora-ray" as ItemId, quantity: 1 }], stats, rarity: "mythic", first: firsts[n++] }));
    return { cast, ...render(<ActivityScreen activity={{ ...fishingAt(POND), act: cast }} stats={stats} items={[{ itemId: "fishing-pole", quantity: 1 }]} month={12} onStats={() => {}} onRefresh={() => {}} onOffline={() => {}} />) };
  }
  const auto = () => screen.getByRole("button", { name: "Auto" });

  it("the pop-up comes once the card has turned over, and nothing can be cast before it", async () => {
    pond(true, false);
    await pass(50);
    fireEvent.click(screen.getByRole("button", { name: /Cast your line/ }));
    await pass(MOTION_MS + 100 + FLIP_MS);
    expect(screen.getByTestId("catch-card")).toHaveAttribute("data-flipped", "true");
    expect(heard).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: /Casting/ })).toBeDisabled();
    await pass(FIRST_FISH_MS);
    expect(heard.mock.calls).toEqual([["aurora-ray"]]);
    expect(screen.getByRole("button", { name: /Cast your line/ })).toBeEnabled();
  });

  it("Auto goes on after the same Mythic again, stops at a first, and stays off", async () => {
    const { cast } = pond(false, true);
    await pass(50);
    fireEvent.click(auto());
    await pass(MOTION_MS + 100 + FLIP_MS);
    expect(auto()).toHaveAttribute("aria-pressed", "true");
    await pass(AUTO_BIG_CATCH_MS + MOTION_MS + 100 + FLIP_MS + FIRST_FISH_MS);
    expect(cast).toHaveBeenCalledTimes(2);
    expect(auto()).toHaveAttribute("aria-pressed", "false");
    expect(heard).toHaveBeenCalledTimes(1);
    await pass(AUTO_BIG_CATCH_MS + AUTO_GAP_MS + MOTION_MS);
    expect(cast).toHaveBeenCalledTimes(2);
  });

  it("leaving before the card turns over, or before the answer, still shows it", async () => {
    const first = pond(true);
    await pass(50);
    fireEvent.click(screen.getByRole("button", { name: /Cast your line/ }));
    await pass(MOTION_MS + 100);
    first.unmount();
    expect(heard).toHaveBeenCalledTimes(1);
    const second = pond(true);
    await pass(50);
    fireEvent.click(screen.getByRole("button", { name: /Cast your line/ }));
    await pass(100);
    second.unmount();
    await pass(MOTION_MS + 100);
    expect(heard).toHaveBeenCalledTimes(2);
  });

  it("with Reduce Motion it comes sooner", async () => {
    setOn("calm", true);
    pond(true);
    await pass(50);
    fireEvent.click(screen.getByRole("button", { name: /Cast your line/ }));
    await pass(CALM_MS + 100 + FLIP_MS + CALM_FIRST_FISH_MS);
    expect(heard).toHaveBeenCalledTimes(1);
  });
});

it("showFirst says which fish", () => {
  const heard = vi.fn();
  const listen = (e: Event) => heard((e as CustomEvent).detail);
  window.addEventListener(FIRST_FISH_EVENT, listen);
  showFirst("trout");
  window.removeEventListener(FIRST_FISH_EVENT, listen);
  expect(heard).toHaveBeenCalledWith("trout");
});
