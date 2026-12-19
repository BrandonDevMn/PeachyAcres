import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import FieldScreen, { slotPicture } from "../src/components/FieldScreen";
import App from "../src/App";
import { ALL_ICONS } from "../src/icons";
import type { FieldSlot, GameDate } from "@shared/types";

// Covers docs/specs/029-farming.md, AC-6 and the app side of AC-2 to AC-4 and AC-8. The rules
// themselves are tested on the server (backend/tests/game/farming.test.ts, routes/farming.test.ts).

const empty = (slot: number): FieldSlot => ({ slot, crop: null, wateredDays: 0, wateredToday: false, ripe: false });
const SPRONG: GameDate = { dayCount: 3, year: 1, month: "sprong", day: 4 };
const stats = (energy: number) => ({ energy: { current: energy, max: 100 }, health: { current: 10, max: 10 } });

type Server = { slots: FieldSlot[]; posts: { path: string; body: unknown }[]; refuse?: string; fail?: boolean };

function fakeServer(slots: FieldSlot[]): Server {
  const s: Server = { slots, posts: [] };
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      if (url === "/api/v1/me/field" && !init?.method) return s.fail ? new Response("", { status: 500 }) : Response.json({ slots: s.slots });
      if (url.startsWith("/api/v1/me/field/") && init?.method === "POST") {
        const body = JSON.parse(String(init.body)) as { slot?: number };
        s.posts.push({ path: url.slice("/api/v1/me/field/".length), body });
        if (s.fail) return new Response("", { status: 500 });
        if (s.refuse) return Response.json({ error: { code: "x", message: s.refuse } }, { status: 409 });
        const kind = url.split("/").pop();
        if (kind === "plantings") {
          s.slots = s.slots.map((x) => (x.slot === body.slot ? { ...x, crop: "strawberry" } : x));
          return Response.json({ slots: s.slots, items: [] });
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

function field(slots: FieldSlot[], date: GameDate = SPRONG) {
  const onStats = vi.fn();
  const onOffline = vi.fn();
  const server = fakeServer(slots);
  render(<FieldScreen date={date} onStats={onStats} onOffline={onOffline} />);
  return { server, onStats, onOffline };
}

const SLOTS: FieldSlot[] = [
  empty(1),
  { slot: 2, crop: "strawberry", wateredDays: 2, wateredToday: false, ripe: false },
  { slot: 3, crop: "strawberry", wateredDays: 6, wateredToday: true, ripe: false },
  { slot: 4, crop: "strawberry", wateredDays: 10, wateredToday: false, ripe: true },
  ...[5, 6, 7, 8, 9, 10].map(empty),
];

describe("AC-6: the field", () => {
  it("10 slots: empty soil, a sprout with 2/10 and a drop, a plant with a tick, a ripe crop", async () => {
    field(SLOTS);
    const slots = within(await screen.findByRole("list", { name: "Field" })).getAllByRole("button");
    expect(slots).toHaveLength(10);
    expect(slots[0]!.querySelector("img")?.getAttribute("src")).toBe("/icons/field-soil.png");
    expect(slots[0]).toHaveAccessibleName("Slot 1: empty. Plant");
    expect(slots[1]!.querySelector("img")?.getAttribute("src")).toBe("/icons/field-sprout.png");
    expect(slots[1]).toHaveTextContent("2/10");
    expect(slots[1]).toHaveTextContent("💧");
    expect(slots[2]!.querySelector("img")?.getAttribute("src")).toBe("/icons/field-strawberry-plant.png");
    expect(slots[2]).toHaveTextContent("✓");
    expect(slots[3]!.querySelector("img")?.getAttribute("src")).toBe("/icons/field-strawberry-ripe.png");
    expect(slots[3]).toHaveAccessibleName("Slot 4: Strawberry, ripe. Harvest");
    expect(screen.getByText(/Strawberries grow in Sprong\. Sweet, juicy berries/)).toBeInTheDocument();
  });

  it("slot pictures", () => {
    expect(slotPicture(empty(1))).toBe("soil");
    expect(slotPicture({ slot: 1, crop: "pumpkin", wateredDays: 4, wateredToday: false, ripe: false })).toBe("sprout");
    expect(slotPicture({ slot: 1, crop: "pumpkin", wateredDays: 5, wateredToday: false, ripe: false })).toBe("pumpkin-plant");
    expect(slotPicture({ slot: 1, crop: "peach", wateredDays: 10, wateredToday: false, ripe: true })).toBe("peach-ripe");
  });

  it("Winturr says the ground is frozen", async () => {
    field(SLOTS.map((s) => empty(s.slot)), { dayCount: 95, year: 1, month: "winturr", day: 6 });
    expect(await screen.findByText("The ground is frozen. Nothing grows in Winturr.")).toBeInTheDocument();
  });

  it("the farm page shows the field under Sleep", async () => {
    const server = fakeServer(SLOTS);
    vi.mocked(fetch).mockImplementation(async (url: string | URL | Request, init?: RequestInit) => {
      const u = String(url);
      if (u === "/api/v1/me") return Response.json({ signedIn: true });
      if (u === "/api/v1/me/character") return Response.json({ character: { userName: "SunnyPeach42", iconId: "fox", stats: stats(100), date: SPRONG } });
      if (u === "/api/v1/me/farm") return Response.json({ farm: { name: "Bramble Farm", iconId: "cottage" } });
      if (u === "/api/v1/health") return Response.json({ ok: true, db: true });
      if (u === "/api/v1/me/field") return Response.json({ slots: server.slots });
      throw new Error(`unexpected ${u} ${init?.method}`);
    });
    render(<App />);
    await screen.findByRole("heading", { name: "Crossroads" });
    await userEvent.click(screen.getByRole("button", { name: /Go to Bramble Farm/ }));
    expect(await screen.findByRole("list", { name: "Field" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Your field" }).compareDocumentPosition(screen.getByRole("button", { name: /Sleep/ }))).toBe(
      Node.DOCUMENT_POSITION_PRECEDING,
    );
  });
});

describe("AC-2 to AC-4: tapping", () => {
  it("an empty slot plants; a dry one waters (energy updates); a ripe one harvests", async () => {
    const { server, onStats } = field(SLOTS);
    const slot = async (n: number) => within(await screen.findByRole("list", { name: "Field" })).getAllByRole("button")[n - 1]!;
    await userEvent.click(await slot(1));
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Planted!"));
    await userEvent.click(await slot(2));
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Watered!"));
    expect(onStats).toHaveBeenCalledWith(stats(99));
    await userEvent.click(await slot(4));
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("You harvested a Strawberry!"));
    expect(server.posts).toEqual([
      { path: "plantings", body: { slot: 1 } },
      { path: "waterings", body: { slot: 2 } },
      { path: "harvests", body: { slot: 4 } },
    ]);
  });

  it("planting late warns how many days are left", async () => {
    field(SLOTS, { dayCount: 23, year: 1, month: "sprong", day: 24 });
    await userEvent.click(within(await screen.findByRole("list", { name: "Field" })).getAllByRole("button")[0]!);
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Planted! Only 7 days left this season."));
  });

  it("Water all, and nothing to water", async () => {
    const { server } = field(SLOTS);
    await screen.findByRole("list", { name: "Field" });
    await userEvent.click(screen.getByRole("button", { name: "Water all (1 energy each)" }));
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Watered 1 plant!"));
    await userEvent.click(screen.getByRole("button", { name: "Water all (1 energy each)" }));
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Nothing needs water right now."));
    expect(server.posts.map((p) => p.body)).toEqual([{}, {}]);
  });

  it("a refusal shows the server's message", async () => {
    const { server } = field(SLOTS);
    await screen.findByRole("list", { name: "Field" });
    server.refuse = "You need a watering can. Petunia has one for you in Peachyville.";
    await userEvent.click(screen.getByRole("button", { name: "Water all (1 energy each)" }));
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("You need a watering can."));
  });

  it("a failure shows the offline screen", async () => {
    const { server, onOffline } = field(SLOTS);
    await screen.findByRole("list", { name: "Field" });
    server.fail = true;
    await userEvent.click(within(screen.getByRole("list", { name: "Field" })).getAllByRole("button")[0]!);
    await waitFor(() => expect(onOffline).toHaveBeenCalled());
  });
});

describe("AC-8: the pictures", () => {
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
