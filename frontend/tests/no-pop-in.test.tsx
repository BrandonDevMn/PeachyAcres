import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import App from "../src/App";
import { FARM_BANNERS, FARM_MENU_PICTURE, PRELOAD_IMAGES, TOWN_BANNERS } from "../src/icons";
import { ICON_CACHE, handleRequest } from "../src/sw/logic";
import { makeCaches } from "./helpers/fakeCaches";
import { openPlace } from "./helpers/nav";
import { fakeKennels } from "./helpers/fakeKennels";

// The screen recording of 2026-12-21: banners showed the last page's picture, and pages filled in late.

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));

const slots = Array.from({ length: 10 }, (_, i) => ({ slot: i + 1, crop: "strawberry", wateredDays: 3, wateredToday: false, ripe: false, sprouted: true }));
const cow = { id: "c1", name: "Stick", fed: true, milkedToday: false };
const hen = { id: "h1", name: "Peep", fed: true, gatheredToday: false };
const dog = { id: "d1", name: "Biscuit", coat: "blenheim" as const, wentToday: false, fed: false, trough: 0 as const };

const ANSWERS: Record<string, unknown> = {
  "/me": { signedIn: true },
  "/me/character": { character: { userName: "SunnyPeach42", iconId: "fox", date: { dayCount: 3, year: 1, month: "sprong", day: 4 }, stats: { energy: { current: 500, max: 1000 }, health: { current: 10, max: 10 } } } },
  "/me/farm": { farm: { name: "Bramble Farm", iconId: "cottage" } },
  "/health": { ok: true, db: true },
  "/me/inventory": { items: [{ itemId: "milk-pail", quantity: 1 }, { itemId: "watering-can", quantity: 1 }] },
  "/me/battle": { battle: null },
  "/me/plots": { plots: [{ plot: 1, ripe: 0, thirsty: 10, growing: 10, empty: 0 }], nextPrice: 250 },
  "/me/barns": { barns: [{ barn: 1, trough: 0, stalls: [cow, null, null, null] }] },
  "/me/coops": { coops: [{ coop: 1, trough: 0, nests: [hen, null, null, null] }] },
  "/me/dogs": fakeKennels([dog]),
  "/me/mail": { letters: [{ id: "l1", place: 1, itemId: "gold-medal" }] },
};

/** Answers at once until `hold()`; after that every request waits for `release()`. */
function server() {
  let gate: Promise<void> | null = null;
  let release = () => {};
  const asked: string[] = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string) => {
    const at = url.replace("/api/v1", "").replace(/\?.*/, "");
    asked.push(at);
    if (gate) await gate;
    if (at === "/me/field") return Response.json({ slots, plot: 1 });
    if (at in ANSWERS) return Response.json(ANSWERS[at]);
    throw new Error(`unexpected ${url}`);
  }));
  return { asked, hold: () => { gate = new Promise((r) => (release = r)); }, release: () => release() };
}

async function started() {
  const s = server();
  render(<App />);
  await screen.findByRole("heading", { name: "Todos" });
  await waitFor(() => expect(s.asked).toEqual(expect.arrayContaining(["/me/field", "/me/mail", "/me/barns", "/me/coops", "/me/dogs"])));
  await act(async () => { await new Promise((r) => setTimeout(r, 20)); });
  s.hold();
  return s;
}

describe("SHELL-10, DS-15: farm pages open complete, before the server answers again", () => {
  it.each([
    ["Plots", "Walking out to the fields…", /^Water all · 10 crops/],
    ["Barns", "Opening the barn doors…", /^Milk all · 1 cows/],
    ["Coops", "Opening the coop door…", /^Gather all · 1 chickens/],
    ["Kennels", "Counting tails…", /^Send all · 1 dogs/],
  ])("%s shows what the game last read; its buttons wait for the fresh answer", async (place, loading, button) => {
    const s = await started();
    await openPlace(place);
    expect(screen.queryByText(loading)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: button })).toBeDisabled();
    if (place === "Plots") expect(within(screen.getByRole("list", { name: "Field" })).getAllByRole("button")).toHaveLength(10);
    s.release();
    await waitFor(() => expect(screen.getByRole("button", { name: button })).toBeEnabled());
  });

  it("Mailbox opens with its letters", async () => {
    await started();
    await openPlace("Mail");
    expect(screen.queryByText("Checking the mailbox…")).not.toBeInTheDocument();
    expect(within(screen.getByRole("list", { name: "Letters" })).getAllByRole("button")).toHaveLength(1);
  });
});

describe("SHELL-16: the banner never shows another page's picture", () => {
  it("each page's banner is its own element, so the last picture can't linger while the next loads", async () => {
    await started();
    await openPlace("Farm");
    const img = () => screen.getByTestId("location-banner").querySelector("img")!;
    const first = img();
    expect(first.getAttribute("src")).toBe(FARM_BANNERS.farm);
    await openPlace("Plots");
    expect(img().getAttribute("src")).toBe(FARM_BANNERS.plots);
    expect(img()).not.toBe(first);
  });
});

describe("DS-6, FE-12: location banners are ready before they're needed", () => {
  it.each([FARM_BANNERS.plots, TOWN_BANNERS.gill])("are loaded when the game starts, and kept on the phone: %s", async (banner) => {
    expect(PRELOAD_IMAGES).toEqual(expect.arrayContaining([...Object.values(FARM_BANNERS), ...Object.values(TOWN_BANNERS)]));
    const storage = makeCaches();
    const fetchFn = vi.fn(async () => new Response("webp", { status: 200, headers: { "Content-Type": "image/webp" } }));
    const req = new Request(`https://peachy.test${banner}`);
    await handleRequest(req, { caches: storage, fetch: fetchFn });
    await handleRequest(req, { caches: storage, fetch: fetchFn });
    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(await (await storage.open(ICON_CACHE)).match(req.url)).toBeDefined();
  });

  it.each([
    ["farm", { ...FARM_BANNERS, menu: FARM_MENU_PICTURE }],
    ["town", TOWN_BANNERS],
  ])("ART-1: every %s banner is a WebP under 200 KB", (name, banners) => {
    const folder = path.resolve(import.meta.dirname, "../public", name);
    // The old banners of the action screens wait one release, for pages still open (docs/handoff.md); theirs are stages now (AVATAR-23).
    const old = ["fishing", "mining", "foraging"].map((a) => `/farm/${a}-banner.webp`);
    expect(readdirSync(folder).map((f) => `/${name}/${f}`).filter((f) => !old.includes(f)).sort()).toEqual([...new Set<string>(Object.values(banners))].filter((f) => f.startsWith(`/${name}/`)).sort()); // a battle has Delving's
    for (const f of readdirSync(folder)) {
      expect(readFileSync(path.join(folder, f)).subarray(8, 12).toString()).toBe("WEBP");
      expect(statSync(path.join(folder, f)).size, f).toBeLessThan(200_000);
    }
  });
});
