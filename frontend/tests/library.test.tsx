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
    await screen.findByRole("heading", { name: "Todos" });
    await openPlace("Shelf Help, Library");
    await userEvent.click(await screen.findByRole("button", { name: /The seasons/ }));
    expect(within(screen.getByRole("banner")).getByRole("heading", { name: "The seasons" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Summer" })).toHaveTextContent("Plant: Peach");
    await userEvent.click(screen.getByRole("button", { name: "Back to Shelf Help" }));
    expect(within(screen.getByRole("banner")).getByRole("heading", { name: "Shelf Help" })).toBeInTheDocument();
  });
});

describe("LIB-3: the real numbers", () => {
  it("the ones worked out from dice", () => {
    expect(text("gathering")).toContain("find something 55% of the time");
    for (const line of ["Coal: 33% of the time, from stage 05.", "Copper Ore: 20% of the time, from stage 11.", "Necronium Ore: 5% of the time, from stage 81.", "Honey: 33% of the time, from stage 11."]) expect(text("gathering")).toContain(line);
    expect(text("gathering")).toContain("6 energy with a Wooden tool, down to 2 with a Necronium one");
    expect(text("creamery")).toContain("Honey turns up when you forage, from stage 11.");
    expect(text("monsters")).toContain("6 health on stage 01 and 1 more each stage. Every 5th stage holds a stronger one, with 2 times the health: 20 on stage 05, 30 on 10.");
    expect(text("monsters")).toContain("Starting a fight takes 1 energy, and you need a Sword. Each attack takes more: 6 with a Wooden one, down to 2 with a Necronium one");
    expect(text("monsters")).toContain("Your chance to hit is 50%, plus your Combat level and your Sword's bonus, minus the monster's defense.");
    expect(text("monsters")).toContain("A Sword does 1 to 6 damage, plus its bonus: 1 for a Stone one, up to 9 for a Necronium one.");
    expect(text("monsters")).toContain("Armor takes damage off every hit: 1 for Wooden, up to 10 for Necronium.");
    expect(text("monsters")).toContain("Sasquatch: Big Swat (1 to 4 damage), Mega Hug (1 to 8 damage, recharges on a d6).");
    expect(text("tools")).toContain("Gold (made at your workbench): Blocks 5 damage a hit, lasts 300 uses");
    expect(text("aquarium")).toContain("Walter builds you an aquarium for 5 Oak Wood, 5 Glass and 500 Peachies.");
    expect(text("bonfire")).toContain("Walter builds you a bonfire for 25 Oak Wood and 25 Peachies."); // FIRE-1, FIRE-2
    expect(text("crafting")).toContain("Diamond: 1 Uncut Diamond");
    expect(text("aquarium")).toContain("It holds 10 fish"); // AQUA-2
    expect(text("smelters")).toContain("Glass: 1 Sand and 1 Coal");
    expect(text("casino")).toContain("You win 50% of the time");
    expect(text("farming")).toContain("6 energy a crop with a Wooden can, down to 2");
    expect(text("tools")).toContain("Iron (1,000 Peachies): 5 energy a try, +15% chance");
    expect(text("tools")).toContain("Iron (500 Peachies): 5 energy an animal or dog, +15% milk, eggs and dog finds");
    expect(text("tools")).toContain("Copper (made at your workbench): 6 energy a try");
    expect(text("tools")).toContain("Diamond (made at your workbench): 4 energy a try");
    expect(text("blessings").match(/No blessing this month/g)).toHaveLength(5);
  });

  it("no number is typed into a book: they all come from balance.ts", () => {
    const source = readFileSync(path.join(import.meta.dirname, "../src/library.ts"), "utf8");
    const typed = [...source.slice(source.indexOf("export const BOOKS")).matchAll(/["`][^"`\n]*["`]/g)]
      .map(([s]) => s.replace(/\$\{[^}]*\}/g, ""))
      .filter((s) => /\d/.test(s));
    // The rules of counting: level 1 and 2, "1% a level", Plot 1 and 2 and its 10 slots, "1 to N", 21.
    const known = /level [12]\b|\b1%|Plot [12]\b|has 10 slots|\b1 to |instead of 1\b|to 21\b/g;
    expect(typed.map((s) => s.replace(known, "")).filter((s) => /\d/.test(s))).toEqual([]);
  });

  it("a recipe with one ingredient reads right", () => {
    expect(text("smelters")).toContain("Coal: 2 Oak Wood");
    for (const line of all) expect(line).not.toMatch(/: +and /);
  });

  it("names every shop as the town does", () => {
    for (const page of ["gill", "rocky", "petunia", "marnie", "community", "walter", "daisy", "lola", "guilds", "library"] as const) expect(text("town")).toContain(PAGES[page].name);
  });
});

describe("LIB-4: every item", () => {
  it("each one, with where it's from and who buys it", () => {
    expect(ITEM_ENTRIES.map((e) => e.id)).toEqual(ITEMS.map((i) => i.id));
    const lines = (id: string) => ITEM_ENTRIES.find((e) => e.id === id)!.lines;
    expect(lines("trout")).toEqual(["Fish. Common. Caught at Lazy Lure Pond.", `Gill at Off the Hook pays ${balance.shops.buys.gill.trout} Peachies.`]);
    expect(lines("iron-axe")).toEqual(["Tools. From Walter Wall, or made at your workbench.", "5 energy a try, +15% chance, lasts 250 uses.", "Costs 1,000 Peachies."]);
    expect(lines("sword")).toContain("Free when you have none.");
    expect(lines("gold-axe")).toEqual(["Tools. Made at your workbench.", "5 energy a try, +20% chance, lasts 300 uses."]); // TOWN-7
    expect(lines("sand")).toEqual(["Stone and jewels. Found in Pebblepick Tunnel, from stage 15. Smelt it into Glass."]);
    expect(lines("bloom-bass")[0]).toBe("Fish. Can't be caught for now. Gill Netter still buys them."); // GATHER-12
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
    expect(names()).toEqual(["Bone", "Serpent Scale", "Tuft of Fur", "Shed Snakeskin", "Iron Heart", "Ember Scale", "Diamond Monocle", "Cracked Helm", "Velvet Cape", "Spiked Shell", "Cursed Crown"]);
    await userEvent.type(box, "zzz");
    expect(screen.getByRole("status")).toHaveTextContent("Nothing by that name.");
  });
});
