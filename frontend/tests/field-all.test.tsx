import type { InventoryItem } from "@shared/items";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { FieldSlot } from "@shared/types";
import { describe, expect, it, vi } from "vitest";
import PlotsScreen from "../src/components/PlotsScreen";
import { seasonLeft } from "../src/components/FieldScreen";
import { countsOf } from "../src/home";
import { asksForEnergy } from "./helpers/energy";

// FARM-10 on the Plots page: farm-wide actions are one request, and every label counts at once.

const DATE = { dayCount: 5, year: 1, month: "sprong" as const, day: 6 };
const STATS = { energy: { current: 40, max: 100 }, health: { current: 10, max: 10 } };
const slot = (n: number, over: Partial<FieldSlot> = {}): FieldSlot => ({ slot: n, crop: null, wateredDays: 0, wateredToday: false, ripe: false, ...over });
const ten = (over: Partial<FieldSlot>) => Array.from({ length: 10 }, (_, i) => slot(i + 1, over));
const BEARING = { crop: "strawberry" as const, wateredDays: 3, sprouted: true, mayBear: true };
const THIRSTY = { crop: "strawberry" as const, wateredDays: 2 };

function server(fields: Record<number, FieldSlot[]>, answer: () => Response | Promise<Response>) {
  const posts: { url: string; body: unknown }[] = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    if (init?.method === "POST") {
      posts.push({ url, body: JSON.parse(String(init.body)) });
      return answer();
    }
    if (url === "/api/v1/me/plots") return Response.json({ plots: Object.entries(fields).map(([n, f]) => ({ plot: Number(n), ripe: 0, ...countsOf(f) })), nextPrice: 500 });
    if (url.startsWith("/api/v1/me/field")) return Response.json({ slots: fields[Number(url.split("plot=")[1] ?? 1)] });
    if (url === "/api/v1/me/inventory") return Response.json({ items: [] });
    throw new Error(`unexpected ${url}`);
  }));
  return posts;
}

const answerOf = (fields: Record<number, FieldSlot[]>, over: object) =>
  Response.json({ plots: Object.entries(fields).map(([n, slots]) => ({ plot: Number(n), ripe: 0, ...countsOf(slots), slots })), items: [], stats: STATS, slots: 20, crops: 0, fruit: [], ...over });

function page(items = [{ itemId: "strawberry-seeds", quantity: 3 }, { itemId: "thistle-seeds", quantity: 25 }, { itemId: "diamond-watering-can", quantity: 1 }] as InventoryItem[]) {
  const spies = { onItems: vi.fn(), onStats: vi.fn(), onToast: vi.fn(), onOffline: vi.fn() };
  render(<PlotsScreen gold={0} items={items} date={DATE} energy={80} {...spies} />);
  return spies;
}
const button = (name: RegExp | string) => screen.getByRole("button", { name });
/** FARMUI-5: one tap starts it; only planting asks which seed. */
async function press(label: RegExp, seed?: RegExp) {
  await waitFor(() => expect(button(label)).toBeEnabled());
  await userEvent.click(button(label));
  if (seed) await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: seed }));
  else expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
}

describe("FARM-10, FARMUI-5, FARMUI-17: farm-wide actions", () => {
  it("FARM-8: Water all: one request, then every plant changes in place and the fruit is in the Bag", async () => {
    const posts = server({ 1: ten(BEARING), 2: ten(BEARING) }, () =>
      answerOf({ 1: ten({ ...BEARING, wateredToday: true, mayBear: false, fruited: true }), 2: ten({ ...BEARING, wateredToday: true, mayBear: false }) }, { crops: 10, fruit: [{ itemId: "strawberry", quantity: 10 }], items: [{ itemId: "strawberry", quantity: 23 }] }));
    const spies = page();
    await press(/^Water all · 20 crops/);
    expect(await screen.findByRole("button", { name: "Water all · Nothing thirsty" })).toBeDisabled();
    expect(screen.queryByRole("button", { name: /^Harvest/ })).not.toBeInTheDocument();
    expect(posts).toEqual([{ url: "/api/v1/me/field/all", body: { action: "water" } }]);
    expect(screen.getAllByRole("button", { name: /gave a fruit today/ })).toHaveLength(10);
    expect(spies.onToast).toHaveBeenCalledExactlyOnceWith({ icon: "/icons/item-strawberry.png", text: "Watered 20 plants. +10 Strawberry" });
    expect(spies.onItems).toHaveBeenCalledWith([{ itemId: "strawberry", quantity: 23 }]);
    expect(spies.onStats).toHaveBeenCalledWith(STATS);
  });

  it.each([
    [undefined, { action: "water" }, THIRSTY, /^Water all · 20 crops/, "Watering…", "Watered 20 plants"],
    [/^Thistles/, { action: "plant", crop: "thistle" }, {}, /^Plant all · 20 empty slots/, "Planting…", "Planted 20 crops"],
  ])("one request too: %s %j", async (seed, sent, start, label, doing, toast) => {
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    const after = ten({ ...THIRSTY, wateredToday: true });
    const posts = server({ 1: ten(start), 2: ten(start) }, async () => {
      await gate;
      return answerOf({ 1: after, 2: after }, {});
    });
    const spies = page();
    await press(label, seed);
    expect(await screen.findByRole("button", { name: doing })).toBeDisabled();
    await act(async () => release());
    await waitFor(() => expect(spies.onToast).toHaveBeenCalledWith(expect.objectContaining({ text: toast })));
    expect(posts).toEqual([{ url: "/api/v1/me/field/all", body: sent }]);
  });

  it("a refusal shows the server's words", async () => {
    server({ 1: ten(BEARING) }, () => Response.json({ error: { code: "field_changed", message: "Your field just changed. Try again." } }, { status: 409 }));
    page();
    await press(/^Water all · 10/);
    expect(await screen.findByText("Your field just changed. Try again.")).toBeInTheDocument();
    await waitFor(() => expect(button(/^Water all · 10/)).toBeEnabled());
  });

  it("a lost connection goes offline", async () => {
    server({ 1: ten(BEARING) }, () => Promise.reject(new Error("down")));
    const spies = page();
    await press(/^Water all · 10/);
    await waitFor(() => expect(spies.onOffline).toHaveBeenCalled());
  });
});

describe("FARMUI-4: the farm-wide labels count a single slot's change at once", () => {
  it("watering one slot takes it off Water all, and the Bag hears of its fruit", async () => {
    const left = ten(BEARING).map((s) => (s.slot === 1 ? { ...s, wateredToday: true, mayBear: false, fruited: true } : s));
    server({ 1: ten(BEARING) }, () => Response.json({ slots: left, plot: 1, stats: STATS, watered: 1, items: [{ itemId: "strawberry", quantity: 1 }], fruit: [{ itemId: "strawberry", quantity: 1 }] }));
    const spies = page();
    await screen.findByRole("button", { name: /^Water all · 10 crops/ });
    const first = within(await screen.findByRole("list", { name: "Field" })).getAllByRole("button")[0]!;
    await waitFor(() => expect(first).toBeEnabled());
    await userEvent.click(first);
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Water (4 energy)" }));
    expect(await screen.findByRole("button", { name: /^Water all · 9 crops/ })).toBeInTheDocument();
    expect(spies.onItems).toHaveBeenCalledWith([{ itemId: "strawberry", quantity: 1 }]);
  });
});

describe("FARM-12: late in the season", () => {
  it("the planting pop-up says how long is left; after day 26 there's no planting", async () => {
    server({ 1: ten({}) }, async () => Response.json({}));
    const show = (day: number) => <PlotsScreen gold={0} items={[{ itemId: "strawberry-seeds", quantity: 3 }, { itemId: "watering-can", quantity: 1 }] as InventoryItem[]} date={{ ...DATE, dayCount: day - 1, day }} energy={80} onOffline={() => {}} />;
    const { rerender } = render(show(26));
    await waitFor(() => expect(button(/^Plant all/)).toBeEnabled());
    await userEvent.click(button(/^Plant all/));
    expect(screen.getByRole("dialog")).toHaveTextContent("4 days left of Spring. Plants die when it ends.");
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Not now" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    rerender(show(27));
    expect(button("Plant all · Too late this season")).toBeDisabled();
    await userEvent.click(within(screen.getByRole("list", { name: "Field" })).getAllByRole("button")[0]!);
    expect(screen.getByRole("dialog", { name: "Slot 1 is empty" })).toHaveTextContent("Too late to plant this season.");
  });
  it("the last days, and no season", () => {
    expect([seasonLeft({ ...DATE, day: 29 }), seasonLeft({ ...DATE, day: 30 }), seasonLeft({ ...DATE, month: "winturr" }), seasonLeft(undefined)]).toEqual([
      "1 day left of Spring. Plants die when it ends.", "It's the last day of Spring. Plants die when it ends.", null, null,
    ]);
  });
});

describe("FARMUI-15: Water all with less energy than crops", () => {
  const show = (energy: number, can: string) => {
    server({ 1: ten(THIRSTY), 2: ten(THIRSTY) }, async () => Response.json({}));
    render(<PlotsScreen gold={0} items={[{ itemId: can, quantity: 1 }] as InventoryItem[]} date={DATE} energy={energy} onOffline={() => {}} />);
  };

  it("says how many it can water", async () => {
    show(61, "watering-can");
    await waitFor(() => expect(button("Water all · 10 of 20 crops · 60 energy")).toBeEnabled());
  });

  it("not even one: what's missing", async () => {
    show(3, "watering-can");
    await asksForEnergy(await screen.findByRole("button", { name: "Water all · Need 3 more energy" }), 6);
  });
});

describe("FARMUI-14: Plant all asks which seed", () => {
  const seeds = (n: number) => [{ itemId: "watering-can", quantity: 1 }, { itemId: "strawberry-seeds", quantity: n }].filter((i) => i.quantity) as InventoryItem[];
  const open = async (n: number) => {
    const posts = server({ 1: ten({}) }, async () => Response.json({}));
    const onGo = vi.fn();
    render(<PlotsScreen gold={0} items={seeds(n)} date={DATE} energy={50} onOffline={() => {}} onGo={onGo} />);
    await waitFor(() => expect(button(/^Plant all/)).toBeEnabled());
    await userEvent.click(button(/^Plant all/));
    return { posts, onGo, sheet: screen.getByRole("dialog", { name: "What do you want to plant?" }) };
  };

  it("says how many each would plant; one you have none of is off, with the way to Petunia", async () => {
    const { posts, onGo, sheet } = await open(3);
    expect(within(sheet).getByRole("button", { name: "Strawberries, Plants 3 of 10 slots · 18 energy · You have 3" })).toBeEnabled();
    expect(within(sheet).getByRole("button", { name: /^Thistles/ })).toBeDisabled();
    await userEvent.click(within(sheet).getByRole("button", { name: "Buy seeds from Petunia" }));
    expect(onGo).toHaveBeenCalledWith("petunia");
    expect(posts).toEqual([]);
  });

  it("Not now plants nothing", async () => {
    const { posts, sheet } = await open(12);
    expect(sheet).toHaveTextContent("Plants 8 of 10 slots · 48 energy · You have 12");
    await userEvent.click(within(sheet).getByRole("button", { name: "Not now" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(posts).toEqual([]);
  });

  it("no seeds at all: off", async () => {
    server({ 1: ten({}) }, async () => Response.json({}));
    render(<PlotsScreen gold={0} items={[]} date={DATE} energy={50} onOffline={() => {}} />);
    expect(await screen.findByRole("button", { name: "Plant all · No seeds" })).toBeDisabled();
  });

  it("FARMUI-4: seeds but no can: off, and says why", async () => {
    server({ 1: ten({}) }, async () => Response.json({}));
    render(<PlotsScreen gold={0} items={[{ itemId: "strawberry-seeds", quantity: 3 }] as InventoryItem[]} date={DATE} energy={50} onOffline={() => {}} />);
    expect(await screen.findByRole("button", { name: "Plant all · Need watering can" })).toBeDisabled();
  });
});
