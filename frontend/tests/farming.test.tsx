import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { plotsOf } from "./helpers/fakePlots";
import FieldScreen, { slotPicture } from "../src/components/FieldScreen";
import App from "../src/App";
import { ALL_ICONS } from "../src/icons";
import type { FieldSlot, GameDate } from "@shared/types";

// Covers docs/design/farming.md app side of AC-2 to AC-4 and AC-8. The rules
// themselves are tested on the server (backend/tests/game/farming.test.ts, routes/farming.test.ts).

const empty = (slot: number): FieldSlot => ({ slot, crop: null, wateredDays: 0, wateredToday: false, ripe: false });
const SPRONG: GameDate = { dayCount: 3, year: 1, month: "sprong", day: 4 };
const stats = (energy: number) => ({ energy: { current: energy, max: 100 }, health: { current: 10, max: 10 } });

type Server = { slots: FieldSlot[]; posts: { path: string; body: unknown }[]; refuse?: string; fail?: boolean; seeds: number };

function fakeServer(slots: FieldSlot[], seeds = 3): Server {
  const s: Server = { slots, posts: [], seeds };
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      if (url === "/api/v1/me/field" && !init?.method) return s.fail ? new Response("", { status: 500 }) : Response.json({ slots: s.slots });
      if (url === "/api/v1/me/inventory") return Response.json({ items: s.seeds ? [{ itemId: "strawberry-seeds", quantity: s.seeds }] : [] });
      if (url.startsWith("/api/v1/me/field/") && init?.method === "POST") {
        const body = JSON.parse(String(init.body)) as { slot?: number };
        s.posts.push({ path: url.slice("/api/v1/me/field/".length), body });
        if (s.fail) return new Response("", { status: 500 });
        if (s.refuse) return Response.json({ error: { code: "x", message: s.refuse } }, { status: 409 });
        const kind = url.split("/").pop();
        if (kind === "plantings") {
          s.slots = s.slots.map((x) => (x.slot === body.slot ? { ...x, crop: "strawberry" } : x));
          s.seeds -= 1;
          return Response.json({ slots: s.slots, items: s.seeds ? [{ itemId: "strawberry-seeds", quantity: s.seeds }] : [] });
        }
        if (kind === "harvests") {
          const crop = s.slots.find((x) => x.slot === body.slot)!.crop!;
          s.slots = s.slots.map((x) => (x.slot === body.slot ? empty(x.slot) : x));
          return Response.json({ slots: s.slots, items: [], harvested: { itemId: crop, quantity: 1 } });
        }
        const targets = s.slots.filter((x) => x.crop && !x.ripe && !x.wateredToday && (body.slot === undefined || x.slot === body.slot));
        s.slots = s.slots.map((x) => (targets.includes(x) ? { ...x, wateredToday: true, wateredDays: x.wateredDays + 1 } : x));
        return Response.json({ slots: s.slots, stats: stats(100 - targets.length), watered: targets.length });
      }
      throw new Error(`unexpected ${url}`);
    }),
  );
  return s;
}

function field(slots: FieldSlot[], date: GameDate = SPRONG, seeds = 3) {
  const onStats = vi.fn();
  const onOffline = vi.fn();
  const onToast = vi.fn();
  const onGo = vi.fn();
  const server = fakeServer(slots, seeds);
  render(<FieldScreen date={date} farm={{ name: "Bramble Farm", iconId: "cottage" }} onStats={onStats} onOffline={onOffline} onToast={onToast} onGo={onGo} />);
  return { server, onStats, onOffline, onToast, onGo };
}

/** FARMUI-4: a tap opens the slot's sheet; this presses one of its buttons. */
async function inSheet(slot: number, button: string | RegExp) {
  await userEvent.click(within(await screen.findByRole("list", { name: "Field" })).getAllByRole("button")[slot - 1]!);
  await userEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: button }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
}

const SLOTS: FieldSlot[] = [
  empty(1),
  { slot: 2, crop: "strawberry", wateredDays: 2, wateredToday: false, ripe: false },
  { slot: 3, crop: "strawberry", wateredDays: 6, wateredToday: true, ripe: false },
  { slot: 4, crop: "strawberry", wateredDays: 10, wateredToday: false, ripe: true },
  ...[5, 6, 7, 8, 9, 10].map(empty),
];

describe("FARMUI-1, FARMUI-3: the field", () => {
  it("10 slots: empty soil, a sprout with 2/10 and a drop, a plant with a check, a ripe crop with a star", async () => {
    field(SLOTS);
    const slots = within(await screen.findByRole("list", { name: "Field" })).getAllByRole("button");
    expect(slots).toHaveLength(10);
    expect(slots[0]!.querySelector("img")?.getAttribute("src")).toBe("/icons/field-soil.png");
    expect(slots[0]).toHaveAccessibleName("Slot 1: empty");
    expect(slots[1]!.querySelector("img")?.getAttribute("src")).toBe("/icons/field-sprout.png");
    expect(slots[1]).toHaveTextContent("2/10");
    expect(slots[1]).toHaveTextContent("💧");
    expect(slots[1]).toHaveAccessibleName("Slot 2: Strawberry, 2 of 10 days, needs water");
    expect(slots[2]!.querySelector("img")?.getAttribute("src")).toBe("/icons/field-strawberry-plant.png");
    expect(slots[2]).toHaveTextContent("✓");
    expect(slots[3]!.querySelector("img")?.getAttribute("src")).toBe("/icons/field-strawberry-ripe.png");
    expect(slots[3]).toHaveTextContent("★");
    expect(slots[3]).toHaveAccessibleName("Slot 4: Strawberry, ripe");
    expect(screen.getByRole("heading", { name: "Strawberries grow in Spring" })).toBeInTheDocument();
    expect(screen.getByText(/Sweet, juicy berries/)).toBeInTheDocument();
  });

  it("slot pictures", () => {
    expect(slotPicture(empty(1))).toBe("soil");
    expect(slotPicture({ slot: 1, crop: "pumpkin", wateredDays: 4, wateredToday: false, ripe: false })).toBe("sprout");
    expect(slotPicture({ slot: 1, crop: "pumpkin", wateredDays: 5, wateredToday: false, ripe: false })).toBe("pumpkin-plant");
    expect(slotPicture({ slot: 1, crop: "peach", wateredDays: 10, wateredToday: false, ripe: true })).toBe("peach-ripe");
  });

  it("Winter says the ground is frozen", async () => {
    field(SLOTS.map((s) => empty(s.slot)), { dayCount: 95, year: 1, month: "winturr", day: 6 });
    expect(await screen.findByRole("heading", { name: "Winter: the ground is frozen" })).toBeInTheDocument();
    expect(screen.getByText("Nothing grows until Spring.")).toBeInTheDocument();
  });

  it("the field is in Plots now: Farm shows the banner, then Plots, Sleep, Mailbox (docs/design/farming.md)", async () => {
    const server = fakeServer(SLOTS);
    vi.mocked(fetch).mockImplementation(async (url: string | URL | Request, init?: RequestInit) => {
      const u = String(url);
      if (u === "/api/v1/me") return Response.json({ signedIn: true });
      if (u === "/api/v1/me/character") return Response.json({ character: { userName: "SunnyPeach42", iconId: "fox", stats: stats(100), date: SPRONG } });
      if (u === "/api/v1/me/farm") return Response.json({ farm: { name: "Bramble Farm", iconId: "cottage" } });
      if (u === "/api/v1/health") return Response.json({ ok: true, db: true });
      if (u === "/api/v1/me/field") return Response.json({ slots: server.slots });
      if (u === "/api/v1/me/plots") return Response.json(plotsOf(server.slots));
      if (u === "/api/v1/me/inventory") return Response.json({ items: [] });
      if (u === "/api/v1/me/mail") return Response.json({ letters: [] });
      if (u === "/api/v1/me/battle") return Response.json({ battle: null });
      throw new Error(`unexpected ${u} ${init?.method}`);
    });
    render(<App />);
    await screen.findByRole("heading", { name: "Crossroads" });
    await userEvent.click(screen.getByRole("button", { name: /Go to Bramble Farm/ }));
    expect(screen.getByTestId("farm-banner")).toBeInTheDocument();
    const rows = within(screen.getByRole("list", { name: "Farm" })).getAllByRole("button");
    expect(rows.map((r) => r.querySelector(".font-bold")?.textContent)).toEqual(["Plots", "Sleep", "Mailbox"]);
    expect(screen.queryByRole("list", { name: "Field" })).not.toBeInTheDocument();
    await userEvent.click(rows[0]!);
    await userEvent.click(within(await screen.findByRole("list", { name: "Your plots" })).getByRole("button", { name: /Plot 1/ }));
    expect(await screen.findByRole("list", { name: "Field" })).toBeInTheDocument();
  });
});

describe("FARMUI-4, FARMUI-6: the actions, from the slot's sheet", () => {
  it("an empty slot plants; a dry one waters (energy updates); a ripe one harvests", async () => {
    const { server, onStats, onToast } = field(SLOTS);
    await inSheet(1, "Plant");
    expect(onToast).toHaveBeenLastCalledWith({ icon: "/icons/item-strawberry-seeds.png", text: "−1 Strawberry seeds" });
    await inSheet(2, "Water (1 energy)");
    expect(onStats).toHaveBeenCalledWith(stats(99));
    expect(onToast).toHaveBeenLastCalledWith({ text: "Watered 1 plant" });
    await inSheet(4, "Harvest");
    expect(onToast).toHaveBeenLastCalledWith({ icon: "/icons/item-strawberry.png", text: "+1 Strawberry" });
    expect(server.posts).toEqual([
      { path: "plantings", body: { slot: 1 } },
      { path: "waterings", body: { slot: 2 } },
      { path: "harvests", body: { slot: 4 } },
    ]);
  });

  it("planting late warns how many days are left", async () => {
    field(SLOTS, { dayCount: 23, year: 1, month: "sprong", day: 24 });
    await inSheet(1, "Plant");
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Planted! Only 7 days left this season."));
  });

  it("Water all says how many, then greys out when none need water", async () => {
    const { server, onToast } = field(SLOTS);
    await screen.findByRole("list", { name: "Field" });
    await userEvent.click(screen.getByRole("button", { name: "Water all, 1 needs water, 1 energy each" }));
    await waitFor(() => expect(onToast).toHaveBeenLastCalledWith({ text: "Watered 1 plant" }));
    expect(screen.getByRole("button", { name: "Nothing needs water" })).toBeDisabled();
    expect(server.posts.map((p) => p.body)).toEqual([{}]);
  });

  it("the server finding nothing to water says so", async () => {
    const { server } = field(SLOTS);
    await screen.findByRole("list", { name: "Field" });
    // Another device watered first: the field here is out of date.
    server.slots = server.slots.map((x) => (x.crop && !x.ripe ? { ...x, wateredToday: true } : x));
    await userEvent.click(screen.getByRole("button", { name: /Water all/ }));
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Nothing needs water right now."));
  });

  it("a refusal shows the server's message", async () => {
    const { server } = field(SLOTS);
    await screen.findByRole("list", { name: "Field" });
    server.refuse = "You need a watering can. Petunia has one for you in Peachyville.";
    await userEvent.click(screen.getByRole("button", { name: /Water all/ }));
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("You need a watering can."));
  });

  it("a failure shows the offline screen", async () => {
    const { server, onOffline } = field(SLOTS);
    await screen.findByRole("list", { name: "Field" });
    server.fail = true;
    await userEvent.click(within(screen.getByRole("list", { name: "Field" })).getAllByRole("button")[0]!);
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Plant" }));
    await waitFor(() => expect(onOffline).toHaveBeenCalled());
  });
});

describe("FARMUI-3: the pictures", () => {
  it("field and farming item icons are listed", () => {
    expect(ALL_ICONS).toEqual(
      expect.arrayContaining([
        "field-soil",
        "field-sprout",
        "field-pumpkin-ripe",
        "item-watering-can",
        "item-strawberry-seeds",
        "item-peach",
        "person-petunia",
      ]),
    );
  });
});
