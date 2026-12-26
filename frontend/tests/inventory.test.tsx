import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CLOTHES, clothesOf } from "@shared/avatar";
import { itemIcon } from "../src/icons";
import { ITEMS, itemPicture } from "@shared/items";
import { getInventory } from "../src/api";
import App from "../src/App";
import { openPlace } from "./helpers/nav";

// Covers docs/design/items.md (browser side). Starting items and the server's
// rules are in backend/tests/game/inventory.test.ts and backend/tests/routes/inventory.test.ts.

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));

const STARTING = [
  { itemId: "gold", quantity: 10 },
  { itemId: "fishing-pole", quantity: 1 },
];

function fakeServer(opts: { items?: object[]; inventoryStatus?: number; db?: boolean } = {}) {
  const fetchMock = vi.fn(async (url: string) => {
    if (url === "/api/v1/me") return Response.json({ signedIn: true });
    if (url === "/api/v1/me/character") return Response.json({ character: { userName: "SunnyPeach42", iconId: "fox" } });
    if (url === "/api/v1/me/farm") return Response.json({ farm: { name: "Bramble Farm", iconId: "cottage" } });
    if (url === "/api/v1/health") return Response.json({ ok: true, db: opts.db ?? true });
    if (url === "/api/v1/me/inventory") {
      if (opts.inventoryStatus) return new Response("", { status: opts.inventoryStatus });
      return Response.json({ items: opts.items ?? STARTING });
    }
    throw new Error(`unexpected ${url}`);
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => vi.unstubAllGlobals());

const bar = () => screen.getByRole("banner");

async function inInventory(opts: Parameters<typeof fakeServer>[0] = {}) {
  const fetchMock = fakeServer(opts);
  render(<App />);
  await screen.findByRole("heading", { name: "Todos" });
  await openPlace("Bag"); // docs/ux/design-system.md: the Bag tab
  return fetchMock;
}

describe("BAG-1: the Bag page", () => {
  it("is the You section's Bag tile, titled Bag, with no Back", async () => {
    await inInventory();
    expect(within(bar()).getByRole("heading", { name: "Bag" })).toBeInTheDocument();
    expect(within(bar()).queryByRole("button", { name: /^Back/ })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Open The Crossroads" }));
    const tile = within(screen.getByRole("region", { name: "You" })).getByRole("button", { name: "Bag" });
    expect(tile.querySelector("img")?.getAttribute("src")).toBe("/icons/menu-inventory.png");
  });
});

describe("BAG-2: the grid", () => {
  it("shows Fishing pole with 1, with its icon and name, from the server (Peachies is in the HUD)", async () => {
    const fetchMock = await inInventory();
    const grid = await screen.findByRole("list", { name: "Your items" });
    const tiles = within(grid).getAllByRole("listitem");
    // BAG-2: Peachies shows in the footer, not as a tile. INV-2: the picture and the count; the name is read aloud.
    expect(tiles.map((t) => t.textContent)).toEqual(["1"]);
    expect(tiles.map((t) => t.querySelector("img")?.getAttribute("src"))).toEqual(["/icons/item-fishing-pole.png"]);
    expect(grid.className).toContain("grid-cols-5");
    expect(within(grid).getByRole("button", { name: "Wooden Fishing pole, 1" })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith("/api/v1/me/inventory", expect.anything());
  });

  it("ITEM-5: has a pixel icon in public/icons for every item, and no others (docs/ux/design-system.md)", () => {
    const dir = path.resolve(import.meta.dirname, "../public/icons"); // docs/ux/design-system.md
    // docs/design/community.md: plus one picture per medal colour (every tier shares it) and the letter.
    const extra = ["gold-medal", "silver-medal", "bronze-medal", "letter"].map((id) => `item-${id}.png`);
    // Clothes have their own (AVATAR-28).
    for (const { id } of CLOTHES) expect(existsSync(path.join(import.meta.dirname, "../public", itemIcon(id))), id).toBe(true);
    expect(readdirSync(dir).filter((f) => f.startsWith("item-")).sort()).toEqual([...new Set(ITEMS.filter(({ id }) => !clothesOf(id)).map(({ id }) => `item-${itemPicture(id)}.png`)), ...extra].sort());
  });
});

describe("BAG-2: empty", () => {
  it("says the backpack is empty", async () => {
    await inInventory({ items: [] });
    expect(await screen.findByText("Your backpack is empty.")).toBeInTheDocument();
  });
});

describe("SHELL-14: getting back", () => {
  it("Profile and back to the Bag, through the launcher", async () => {
    await inInventory();
    await openPlace("Profile");
    expect(within(bar()).getByRole("heading", { name: "Profile" })).toBeInTheDocument();
    await openPlace("Bag");
    expect(within(bar()).getByRole("heading", { name: "Bag" })).toBeInTheDocument();
  });
});

describe("FE-11, BAG-5: tap targets, and failures", () => {
  it("every button in the Bag is at least 44 x 44 points", async () => {
    await inInventory();
    await screen.findByRole("list", { name: "Your items" });
    for (const b of screen.getAllByRole("button")) expect(b.className, b.getAttribute("aria-label") ?? "").toContain("min-h-11");
  });

  it("goes to the offline screen when the inventory can't be loaded", async () => {
    await inInventory({ inventoryStatus: 500 });
    expect(await screen.findByText("Can't reach the farm")).toBeInTheDocument();
  });

  it("shows the closed message in the Bag when the database is down", async () => {
    await inInventory({ db: false });
    expect(screen.getByText("The farm is closed. Try again soon.")).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Your items" })).not.toBeInTheDocument();
  });

  it("getInventory throws on a server error", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 503 })));
    await expect(getInventory()).rejects.toThrow("Inventory failed: 503");
  });
});
