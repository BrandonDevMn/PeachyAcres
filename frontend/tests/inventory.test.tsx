import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { readdirSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ITEMS } from "@shared/items";
import { getInventory } from "../src/api";
import App from "../src/App";
import { INVENTORY } from "../src/menus";
import { viaMenu } from "./helpers/nav";

// Covers docs/specs/008-inventory.md, AC-4 to AC-9 (browser side). Starting items and the server's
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

async function onYourPage(opts: Parameters<typeof fakeServer>[0] = {}) {
  const fetchMock = fakeServer(opts);
  render(<App />);
  await screen.findByRole("heading", { name: "Crossroads" });
  await viaMenu("You");
  return fetchMock;
}

async function inInventory(opts: Parameters<typeof fakeServer>[0] = {}) {
  const fetchMock = fakeServer(opts);
  render(<App />);
  await screen.findByRole("heading", { name: "Crossroads" });
  await userEvent.click(screen.getByRole("button", { name: "Bag" })); // docs/ux/design-system.md: the Bag tab
  return fetchMock;
}

describe("AC-4: your page", () => {
  it("goes Back to the Crossroads (spec 052), and the Inventory is the footer's Bag", async () => {
    await onYourPage();
    const buttons = within(screen.getByRole("main")).getAllByRole("button");
    expect(buttons.map((b) => b.getAttribute("aria-label") ?? b.textContent)).toEqual([
      expect.stringContaining("Profile"), // added by docs/design/account.md
      expect.stringContaining("Settings"), // added by docs/design/account.md
      "Share Peachy Acres", // added by docs/design/account.md
    ]);
    expect(within(bar()).getByRole("button", { name: "Back to the Crossroads" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Bag" }).querySelector("img")?.getAttribute("src")).toBe("/icons/menu-inventory.png");
    expect(screen.getByText("More coming soon.")).toBeInTheDocument();
  });
});

describe("AC-5: the Inventory menu", () => {
  it("has its bar, the backpack icon and its pop-up", async () => {
    await inInventory();
    expect(within(bar()).getByRole("heading", { name: "Inventory" })).toBeInTheDocument();
    expect(within(screen.getByRole("contentinfo")).getByRole("button", { name: "Bag" })).toBeInTheDocument();
    await userEvent.click(within(bar()).getByRole("button", { name: "About your inventory" }));
    expect(screen.getByRole("dialog", { name: "Inventory" })).toHaveTextContent(INVENTORY.info);
    expect(INVENTORY.info).toBe("Your backpack holds everything you carry. Items you find, buy and catch will show up here.");
  });
});

describe("AC-6: the grid", () => {
  it("shows Fishing pole with 1, with its icon and name, from the server (Gold is in the HUD)", async () => {
    const fetchMock = await inInventory();
    const grid = await screen.findByRole("list", { name: "Your items" });
    const tiles = within(grid).getAllByRole("listitem");
    // Spec 033 rule 5: Gold shows in the HUD, not as a tile; tiles open a sheet.
    expect(tiles.map((t) => t.textContent)).toEqual(["1Fishing pole"]);
    expect(tiles.map((t) => t.querySelector("img")?.getAttribute("src"))).toEqual(["/icons/item-fishing-pole.png"]);
    expect(grid.className).toContain("grid-cols-3");
    expect(within(grid).getByRole("button", { name: "Fishing pole, 1" })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith("/api/v1/me/inventory", expect.anything());
  });

  it("has a pixel icon in public/icons for every item, and no others (docs/ux/design-system.md)", () => {
    const dir = path.resolve(import.meta.dirname, "../public/icons"); // docs/ux/design-system.md
    // Spec 043: plus one picture per medal colour (every tier shares it) and the letter.
    const extra = ["gold-medal", "silver-medal", "bronze-medal", "letter"].map((id) => `item-${id}.png`);
    expect(readdirSync(dir).filter((f) => f.startsWith("item-")).sort()).toEqual([...ITEMS.map(({ id }) => `item-${id}.png`), ...extra].sort());
  });
});

describe("AC-7: empty", () => {
  it("says the backpack is empty", async () => {
    await inInventory({ items: [] });
    expect(await screen.findByText("Your backpack is empty.")).toBeInTheDocument();
  });
});

describe("AC-8: getting back (spec 052: Back goes to the Crossroads)", () => {
  it("the menu's You goes to your page, and the footer's Bag comes back to the backpack", async () => {
    await inInventory();
    await userEvent.click(within(bar()).getByRole("button", { name: "Back to the Crossroads" }));
    expect(within(bar()).getByRole("heading", { name: "Crossroads" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Bag" }));
    await viaMenu("You");
    expect(within(bar()).getByRole("heading", { name: "SunnyPeach42" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Bag" }));
    expect(within(bar()).getByRole("heading", { name: "Inventory" })).toBeInTheDocument();
  });
});

describe("AC-9: tap targets, and failures", () => {
  it("every button on your page and in the Inventory is at least 44 x 44 points", async () => {
    await inInventory();
    await screen.findByRole("list", { name: "Your items" });
    for (const b of screen.getAllByRole("button")) expect(b.className, b.getAttribute("aria-label") ?? "").toContain("min-h-11");
  });

  it("goes to the offline screen when the inventory can't be loaded", async () => {
    await inInventory({ inventoryStatus: 500 });
    expect(await screen.findByText("Can't reach the farm")).toBeInTheDocument();
  });

  it("shows the closed message on your page when the database is down", async () => {
    await onYourPage({ db: false });
    expect(screen.getByText("The farm is closed. Try again soon.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Profile" })).not.toBeInTheDocument();
  });

  it("getInventory throws on a server error", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 503 })));
    await expect(getInventory()).rejects.toThrow("Inventory failed: 503");
  });
});
