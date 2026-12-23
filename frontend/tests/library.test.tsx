import { balance } from "@shared/balance";
import { ITEMS } from "@shared/items";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import App from "../src/App";
import { BookScreen, LibraryScreen } from "../src/components/LibraryScreens";
import { BOOKS, ITEM_ENTRIES, PAIGE, sellsFor } from "../src/library";
import { PAGES, TOWN_BIOS } from "../src/menus";
import { openPlace } from "./helpers/nav";

// Covers docs/design/library.md.

const all = BOOKS.flatMap((b) => b.sections.flatMap((s) => s.lines));
const text = (id: string) => BOOKS.find((b) => b.id === id)!.sections.flatMap((s) => [s.title ?? "", ...s.lines]).join("\n");

describe("LIB-1, LIB-2: Shelf Help", () => {
  it("Paige, then the shelf, items first; a book opens", async () => {
    const onOpen = vi.fn();
    render(<LibraryScreen onOpen={onOpen} random={() => 0.99} />);
    expect(screen.getByTestId("paige-says")).toHaveTextContent(PAIGE.greetings[2]);
    expect(screen.getByRole("img", { name: "Paige Turner" })).toHaveAttribute("src", "/icons/person-paige.png");
    const books = within(screen.getByRole("list", { name: "Books" })).getAllByRole("button");
    expect(books).toHaveLength(BOOKS.length + 1);
    expect(books[0]).toHaveTextContent("Every item");
    await userEvent.click(books[1]!);
    expect(onOpen).toHaveBeenCalledWith({ id: "start", title: "Getting started" });
    expect(TOWN_BIOS.paige).toContain("pressed leaf");
  });

  it("every book has something in it and a picture that exists", () => {
    expect(new Set(BOOKS.map((b) => b.id)).size).toBe(BOOKS.length);
    for (const b of BOOKS) {
      expect(b.sections.length, b.id).toBeGreaterThan(0);
      expect(existsSync(path.join(import.meta.dirname, "../public", b.icon)), b.icon).toBe(true);
    }
    for (const line of all) expect(line).not.toMatch(/undefined|NaN|null|\[object/);
  });

  it("opens from the launcher, with Back to the shelf", async () => {
    vi.stubGlobal("fetch", vi.fn(async (url: string) => {
      if (url === "/api/v1/me") return Response.json({ signedIn: true });
      if (url === "/api/v1/me/character") return Response.json({ character: { userName: "Wren", iconId: "fox", stats: { energy: { current: 100, max: 100 }, health: { current: 10, max: 10 } }, date: { dayCount: 0, year: 1, month: "sprong", day: 1 } } });
      if (url === "/api/v1/me/farm") return Response.json({ farm: { name: "Wren Farm", iconId: "cottage" } });
      if (url === "/api/v1/me/inventory") return Response.json({ items: [] });
      if (url === "/api/v1/health") return Response.json({ ok: true, db: true });
      throw new Error(`unexpected ${url}`);
    }));
    render(<App />);
    await screen.findByRole("heading", { name: "Welcome" });
    await openPlace("Shelf Help, Library");
    await userEvent.click(await screen.findByRole("button", { name: /The seasons/ }));
    expect(within(screen.getByRole("banner")).getByRole("heading", { name: "The seasons" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Winter" })).toHaveTextContent("Shiverdeep Pond, home of the Frostbite Flounder");
    await userEvent.click(screen.getByRole("button", { name: "Back to Shelf Help" }));
    expect(within(screen.getByRole("banner")).getByRole("heading", { name: "Shelf Help" })).toBeInTheDocument();
  });
});

describe("LIB-3: the real numbers", () => {
  it("the ones worked out from dice", () => {
    expect(text("gathering")).toContain("find something 60% of the time");
    expect(text("gathering")).toContain("Fishing: every find brings Trout. You also get the season's own fish 10% of the time from stage 3-1.");
    expect(text("gathering")).toContain("Coal 50% of the time from stage 1-5, Iron Ore 33% of the time from stage 2-1, Gold Ore 17% of the time from stage 2-5");
    expect(text("gathering")).toContain("Foraging: every find brings Oak Wood. You also get Honey 33% of the time from stage 2-1 and the season's own discovery 10% of the time from stage 3-1.");
    expect(text("creamery")).toContain("Honey turns up when you forage, in every season, from stage 2-1.");
    expect(text("monsters")).toContain("a 10% chance of a monster");
    expect(text("monsters")).toContain("September it's 5%, and in October 20%");
    expect(text("monsters")).toContain("Wooden one hits for 2 to 5, a Diamond one for 6 to 9");
    expect(text("casino")).toContain("You win 50% of the time");
    expect(text("farming")).toContain("5 energy a crop with a Wooden can, down to 1");
    expect(text("tools")).toContain("Diamond (1,000 Peachies): 6 energy, finds 1 to 5, +20% chance");
    expect(text("tools")).toContain("Diamond (500 Peachies): +20% milk, eggs and dog finds");
    expect(text("blessings")).toContain("5% instead of 10% when you find nothing");
  });

  it("no number is typed into a book: they all come from balance.ts", () => {
    const source = readFileSync(path.join(import.meta.dirname, "../src/library.ts"), "utf8");
    const typed = [...source.slice(source.indexOf("export const BOOKS")).matchAll(/["`][^"`\n]*["`]/g)]
      .map(([s]) => s.replace(/\$\{[^}]*\}/g, ""))
      .filter((s) => /\d/.test(s));
    // The rules of counting: level 1 and 2, "1% a level", Plot 1 and 2 and its 10 slots, "1 to N", 21, stages 1-1 and 2-1.
    const known = /level [12]\b|\b1%|Plot [12]\b|has 10 slots|\b1 to |instead of 1\b|to 21\b|\b[12]-1?/g;
    expect(typed.map((s) => s.replace(known, "")).filter((s) => /\d/.test(s))).toEqual([]);
  });

  it("names every shop as the town does", () => {
    for (const page of ["gill", "rocky", "petunia", "marnie", "community", "walter", "daisy", "lola", "guilds", "library"] as const) expect(text("town")).toContain(PAGES[page].name);
  });
});

describe("LIB-4: every item", () => {
  it("each one, with where it's from and who buys it", () => {
    expect(ITEM_ENTRIES.map((e) => e.id)).toEqual(ITEMS.map((i) => i.id));
    const lines = (id: string) => ITEM_ENTRIES.find((e) => e.id === id)!.lines;
    expect(lines("trout")).toEqual(["Fish. Caught at every season's pond.", `Gill at Off the Hook pays ${balance.shops.buys.gill.trout} Peachies.`]);
    expect(lines("iron-axe")).toEqual(["Tools. From Walter Wall, or made at your workbench.", "8 energy, finds 1 to 3, +10% chance, lasts 200 uses.", "Costs 250 Peachies."]);
    expect(lines("sword")).toContain("Free when you have none.");
    expect(sellsFor("feed")).toBeNull();
    for (const e of ITEM_ENTRIES) expect(e.lines.join(" "), e.id).not.toMatch(/undefined|null|\.\./);
  });

  it("searching by name, or by anything it says", async () => {
    render(<BookScreen id="items" />);
    const names = () => within(screen.getByRole("list", { name: "Items" })).getAllByRole("heading").map((h) => h.textContent);
    expect(names()).toHaveLength(ITEMS.length);
    const box = screen.getByRole("searchbox", { name: "Search items" });
    await userEvent.type(box, "diamond pick");
    expect(names()).toEqual(["Diamond Pickaxe"]);
    await userEvent.clear(box);
    await userEvent.type(box, "marnie at");
    expect(names()).toEqual(["Bone", "Serpent Scale", "Tuft of Fur"]);
    await userEvent.type(box, "zzz");
    expect(screen.getByRole("status")).toHaveTextContent("Nothing by that name.");
  });
});
