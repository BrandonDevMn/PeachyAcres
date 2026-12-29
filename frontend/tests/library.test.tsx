import { WOODS } from "@shared/swaps";
import { balance } from "@shared/balance";
import { BOSSES } from "@shared/bosses";
import { chanceOf, harderBy } from "@shared/chance";
import { hitChance } from "@shared/combat";
import { FISH, FISH_SETS, FISH_SET_IDS, RARITIES } from "@shared/fish";
import { ITEMS, type ItemId, itemName } from "@shared/items";
import { stageAt } from "@shared/stages";
import { RESIDENTS } from "@shared/townspeople";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "../src/App";
import LibraryIcon, { LibraryContext } from "../src/components/LibraryIcon";
import { LibraryScreen, WikiScreen } from "../src/components/LibraryScreens";
import { ENEMIES } from "../src/icons";
import { ALL_PAGES, PAIGE, RESULTS_SHOWN, SECTION, SECTIONS, groupsOf, isOpen, pageFor, search, splitPart, titleOf, wordsOf } from "../src/library";
import { LIBRARY_PAGE, libraryFor } from "../src/libraryPages";
import { PAGES, TOWN_BIOS } from "../src/menus";
import { rememberFarmer } from "../src/offline";
import { setOn } from "../src/switches";
import { UPDATES } from "../src/updates";
import { GUIDE_GROUPS } from "../src/wiki/guides";
import { oneFish } from "../src/wiki/items";
import { BUILDINGS, RECIPES } from "../src/wiki/recipes";
import { lineText, pieces } from "../src/wiki/text";
import { openPlace } from "./helpers/nav";

// Covers docs/design/library.md and docs/ux/library.md.

const src = path.join(import.meta.dirname, "../src");
const words = (id: string, beta = true) => wordsOf(pageFor(id, beta)!);
const rows = (id: string, title: string) => pageFor(id, true)!.parts.find((p) => p.title === title)!.rows!.map((r) => r.id);
/** Every link on a page, in lines, facts, tables and rows. */
const linksOf = (id: string) => {
  const page = ALL_PAGES.find((p) => p.id === id)!;
  const texts = [...page.facts.map((f) => f.value), ...page.parts.flatMap((p) => [...(p.lines ?? []).map(lineText), ...(p.table?.rows.flat() ?? [])])];
  return [...texts.flatMap((t) => pieces(t, titleOf).flatMap((x) => x.to ?? [])), ...page.parts.flatMap((p) => (p.rows ?? []).map((r) => r.id))];
};
afterEach(() => {
  setOn("beta", false);
  vi.unstubAllGlobals();
});

describe("LIB-5, LIB-6: a page for everything", () => {
  it("every item, townsperson, place, boss and monster, each once, with a picture that exists", () => {
    const ids = ALL_PAGES.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    const wanted = [
      ...ITEMS.map((i) => `item:${i.id}`),
      ...RESIDENTS.flatMap((t) => [`person:${t}`, `place:${t}`]),
      ...BUILDINGS.map((b) => `place:${b.id}`),
      ...["pond", "tunnel", "woodland", "delving", "news", "plots"].map((p) => `place:${p}`),
      ...["cow", "chicken", "cavalier"].map((a) => `animal:${a}`),
      ...["todos", "profile", "relationships", "mailbox", "calendar"].map((p) => `place:${p}`),
      ...[...BOSSES.map((b) => b.id), ...ENEMIES].map((m) => `monster:${m}`),
    ];
    for (const id of wanted) expect(ids, id).toContain(id);
    for (const p of ALL_PAGES) {
      expect(existsSync(path.join(src, "../public", p.icon)), p.icon).toBe(true);
      expect(p.facts.length + p.parts.length, p.id).toBeGreaterThan(0);
      expect(`${p.title} ${p.about} ${wordsOf(p)}`, p.id).not.toMatch(/undefined|NaN|null|\[object|\[\[|\]\]|\.\.(?!\.)|Infinity/);
    }
  });

  it("six sections, and every page is listed in one of them", () => {
    expect(SECTIONS.map((s) => SECTION[s].title)).toEqual(["How to play", "Items", "Recipes", "People", "Places", "Monsters"]);
    const listed = SECTIONS.filter((s) => s !== "recipes").flatMap((s) => groupsOf(s, true).flatMap((g) => g.entries.map((e) => e.id)));
    expect(listed.sort()).toEqual(ALL_PAGES.map((p) => p.id).sort());
  });
});

describe("LIB-7: an item's page", () => {
  it("a Diamond Pickaxe goes one step at a time: the Diamond, the uncut one, the mine", () => {
    expect(rows("item:diamond-pickaxe", "How it's made")).toEqual(["item:wood-planks", "item:diamond"]);
    expect(words("item:diamond-pickaxe")).toContain("Diamond ×3");
    expect(words("item:diamond-pickaxe")).not.toContain("Uncut");
    expect(rows("item:diamond", "How it's made")).toEqual(["item:uncut-diamond"]);
    expect(words("item:uncut-diamond")).toContain("Mining in Pebblepick Tunnel, from stage 41: 3% of finds there, and at most 57%, at stage 56. There's none from stage 72 on.");
    expect(linksOf("item:uncut-diamond")).toContain("place:tunnel");
  });

  it("every recipe is on its item's page, and every ingredient says what it makes", () => {
    for (const r of RECIPES) {
      const made = pageFor(`item:${r.makes}`, true)!.parts.find((p) => /made|make it/.test(p.title ?? ""))!;
      expect(made.rows!.map((x) => [x.id, x.note]), r.makes).toEqual(Object.entries(r.needs).map(([id, n]) => [`item:${id}`, `×${n}`]));
      for (const id of Object.keys(r.needs)) expect(rows(`item:${id}`, "Makes"), id).toContain(`item:${r.makes}`);
    }
    for (const id of FISH_SETS.winturr.common) expect(rows(`item:${id}`, "Makes")).toEqual(["item:cooked-fish", "item:health-potion", "item:water-1", "item:water-2", "item:water-3"]); // COOK-2, ALCH-3, MAGIC-11
    for (const id of WOODS) expect(rows(`item:${id}`, "Makes")).toContain("item:wood-planks"); // CRAFT-9
    expect(rows("item:glass", "Builds")).toEqual(["place:alchemy", "place:aquarium"]);
  });

  it("who buys it, for every price there is", () => {
    for (const [who, prices] of Object.entries(balance.shops.buys))
      for (const [id, price] of Object.entries(prices)) {
        const sells = pageFor(`item:${id}`, true)!.facts.find((f) => f.label === "Sells for")!.value;
        expect(sells, id).toContain(price.toLocaleString("en-US"));
        expect(sells, id).toContain(`[[person:${who}]]`);
      }
    expect(words("item:feed")).toContain("Sells for: Nobody buys it");
    expect(words("item:iron-axe")).toContain("Sells for: 24 Peachies new, to Walter Wall");
  });

  it("a fish's own odds are its rarity's, shared by the fish in the pond", () => {
    expect(words("item:aurora-ray")).toContain("0.04% of catches are Mythic. 2 Mythic fish are in the pond at a time, each as likely, so 0.02% of catches in Winter are this one: about 1 in 5,000.");
    expect(words("item:trout")).toContain("Caught at Lazy Lure Pond, all year.");
    for (const set of FISH_SET_IDS) for (const r of RARITIES) for (const id of FISH_SETS[set][r]) expect(words(`item:${id}`)).toMatch(set === "core" ? /all year/ : /only in (Spring|Summer|Fall|Winter)/);
    // FISH-2: everything in the pond in one season adds up to every catch.
    expect(RARITIES.reduce((sum, r) => sum + oneFish(r) * (FISH_SETS.core[r].length + FISH_SETS.sprong[r].length), 0)).toBeCloseTo(100);
  });

  it("everything has a way to get it, or says there's none for now", () => {
    for (const { id } of ITEMS) expect(pageFor(`item:${id}`, true)!.parts.some((p) => /Where to get it|How it's made/.test(p.title ?? "")), id).toBe(true);
    expect(words("item:bloomstone")).toContain("Can't be found for now.");
  });
});

describe("LIB-8: people, places and monsters", () => {
  it("a shop's page has everything it buys and sells", () => {
    for (const who of ["rocky", "petunia", "marnie", "walter", "daisy"] as const) expect(rows(`person:${who}`, "Buys")).toEqual(Object.keys(balance.shops.buys[who]).map((id) => `item:${id}`));
    expect(words("person:gill")).toContain("Mythic 5,000 Peachies");
    expect(rows("person:petunia", "Sells")).toEqual(["item:watering-can", "item:iron-watering-can", "item:strawberry-seeds", "item:peach-seeds", "item:pumpkin-seeds", "item:coffee-seeds", "item:thistle-seeds"]);
    expect(rows("person:walter", "Builds")).toEqual(BUILDINGS.map((b) => `place:${b.id}`).filter((id) => id !== "place:alchemy" && id !== "place:magic-table"));
    expect(rows("person:brewce", "Sells")).toEqual(["place:alchemy", "place:magic-table"]);
    expect(words("person:brewce")).not.toContain("Hearts");
    expect(rows("person:taylor", "Sells")).toHaveLength(42); // TOWN-8
    expect(words("person:taylor")).not.toContain("Hearts");
    expect(words("item:rain-hat")).toContain("Taylor Hemmings sells it all year for 250 Peachies.");
    expect(words("item:jack-o-lantern")).toContain("Can't be found for now.");
    expect(words("place:magic-table")).toContain("Sold by: Brewce Charmwell");
    for (const id of RESIDENTS) expect(words(`person:${id}`)).toContain(TOWN_BIOS[id]);
  });

  it("a building's page has its cost, and what the next ones cost", () => {
    expect(words("place:barns")).toContain("The first costs: 150 Wood Planks, 150 Stone and 150 Peachies");
    expect(words("place:barns")).toContain("No. 3 600 600 600"); // ANIMAL-1
    expect(words("place:aquarium")).toContain("Costs: 5 Wood Planks, 5 Glass and 500 Peachies"); // AQUA-1
    expect(words("place:aquarium")).toContain("It holds 10 fish"); // AQUA-2
    expect(words("place:bonfire")).toContain("Costs: 25 Wood Planks and 25 Peachies"); // FIRE-1, FIRE-2
    expect(words("place:smelters")).toContain("The first costs: 50 Stone and 50 Peachies");
  });

  it("a boss's page has its stats, its moves with its own damage, what it drops and guards", () => {
    for (const b of BOSSES) {
      const s = balance.bosses[b.id];
      const page = words(`monster:${b.id}`);
      for (const say of [`Health: ${s.health}`, `Offense: ${s.offense}`, `Defense: ${s.defense}`, `Drops: ${itemName(b.drop)}`, `Where: Stage ${s.stage} of Pebblepick Tunnel`]) expect(page, b.id).toContain(say);
    }
    expect(words("monster:hissy-fitz")).toContain("Stony Stare 3 to 10 On a 1 on a d6, 16.7% of turns");
    expect(words("monster:hissy-fitz")).toContain("Snake Snap 3 to 6 Always");
    expect(words("monster:hissy-fitz")).toContain("What it is: Medusa"); // BOSS-1
    expect(words("item:peach")).toContain("The signature crop of Peachy Acres.");
    expect(words("monster:hissy-fitz")).toContain("Guards: Copper Ore, from stage 11");
  });

  it("the dungeon's monsters grow as they do in a fight", () => {
    expect(words("monster:sasquatch")).toContain("It has 6 health on stage 01 and 1 more each stage. Every 5th stage it has 2 times as much.");
    expect(words("monster:sasquatch")).toContain("50 110 25 25 +5");
    expect(words("monster:sasquatch")).toContain("Mega Hug 1 to 8");
  });
});

describe("LIB-6: the animals and the player's own pages", () => {
  it("what an animal costs, where it lives, what it gives, names and moving", () => {
    expect(words("animal:cow")).toContain("Costs: 250 Peachies, from Daisy Grazer");
    expect(words("animal:chicken")).toContain("Gives: Egg");
    expect(words("animal:cavalier")).toContain("Coats: Blenheim, or Black and tan");
    expect(words("animal:cow")).toContain("then Move"); // ANIMAL-5
    expect(words("animal:cavalier")).not.toContain("then Move"); // DOG-3: only names
    expect(groupsOf("items", false).find((g) => g.name === "Animals")!.entries.map((e) => e.title)).toEqual(["Feed", "Milk", "Egg", "Cow", "Chicken", "Cavalier"]);
  });
  it("a page of the game says where it is and what it's for", () => {
    expect(words("place:todos")).toContain("With less than 60 energy the only row is Sleep.");
    expect(words("place:calendar")).toContain("Find it in: The Crossroads, under Your farm");
    expect(words("how:farmers")).toContain("up to 4 farmers");
  });
});

describe("LIB-15: a line about everything", () => {
  it("every item, animal and monster has one, all different but a tool's", () => {
    const things = ALL_PAGES.filter((p) => p.section === "items" || p.section === "monsters");
    for (const p of things) expect(p.line, p.id).toMatch(/[.!?]$/);
    const lines = things.map((p) => p.line);
    expect(new Set(lines).size).toBe(lines.length);
    for (const p of ALL_PAGES) if (p.section === "how" || p.section === "people" || p.section === "places") expect(p.line, p.id).toBeUndefined();
  });
  it("a tool's kind and its material, a crop's own, and none that names a hidden monster", () => {
    expect(pageFor("item:iron-pickaxe", false)!.line).toBe("Asks the rock politely, then stops asking. Iron: sensible, sturdy and slightly smug.");
    expect(pageFor("item:peach", false)!.line).toBe("Golden, sun-ripened peaches. The signature crop of Peachy Acres.");
    expect(pageFor("item:bone", true)!.line).toContain("Rattlebones");
    expect(pageFor("item:bone", false)!.line).toBeUndefined(); // LIB-12
  });
  it("no townsperson is spoken for, and no numbers", () => {
    for (const p of ALL_PAGES) if (p.line) expect(p.line, p.id).not.toMatch(/\d|Gill|Rocky|Petunia|Walter|Marnie|Bonnie|Daisy|Lola|Buddy|Paige/);
  });
  it("shows it above the facts", () => {
    render(<Library start="item:coal" />);
    expect(screen.getByText("A diamond with no ambition.").compareDocumentPosition(screen.getByText("Sells for"))).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });
  it("the last small rules", () => {
    expect(words("how:fighting")).toContain("Until it ends you can't fish, mine, forage, start another fight or sleep."); // COMBAT-3
    expect(words("how:town-goal")).toContain("The most in one go is 9,999."); // COMM-3
    expect(words("how:guilds")).toContain("Up to 9,999 of one thing"); // GUILD-9
    expect(words("how:blackjack")).toContain("it waits for you"); // CASINO-7
  });
});

describe("LIB-13: worked out by playing it", () => {
  it("each boss's page says who it's a fair fight for", () => {
    expect(words("monster:hissy-fitz")).toContain("Hissy Fitz is a fair fight at level 3, with Combat level 3, a Stone Sword and Stone Armor. With full health and energy and no food, that wins about 60 fights in 100.");
    expect(words("monster:rusty-hinges")).toContain("With both levels one lower it's about 46, and one higher about 72.");
    expect(words("monster:lichard")).toContain("50 + 8 + 40 − 35 = 63%");
  });
  it("the odds for each cast", () => {
    expect(words("how:fishing")).toContain("Epic 0.6%, 1 in 167 0.94%, 1 in 106"); // 40% and 63% of 1.5%
  });
  it("the hit tables, the dungeon's only with Beta features", () => {
    expect(words("how:hit-chance")).toContain("Iron 66% 70% 75% 85%");
    expect(words("how:hit-chance", false)).toContain("Scorchibald 10 60% 55%");
    expect(words("how:hit-chance", true)).toContain("50 25% 25%");
    expect(words("how:hit-chance", false)).not.toContain("50 25% 25%");
  });
  it("Auto, and when weeks and months turn", () => {
    expect(words("how:auto")).toContain("The odds, the energy, the wear on your tool and the XP are all the same");
    for (const id of ["how:blessings", "how:town-goal"]) expect(words(id)).toContain("midnight UTC"); // TIME-7, COMM-1
  });
});

describe("LIB-9: How to play", () => {
  it("ten groups, in order, each with something in it", () => {
    expect(groupsOf("how", true).map((g) => g.name)).toEqual([...GUIDE_GROUPS]);
    expect(GUIDE_GROUPS).toHaveLength(10);
  });

  it("LIB-14: facts, not profit: what's worth it is for the player to work out", () => {
    for (const p of ALL_PAGES) expect(wordsOf(p), p.id).not.toMatch(/worth it|long run|on average|pays? for (her|it|him)self|break even|earns? the most/i);
  });

  it("Getting around: the menu, the Bag, the all buttons and Settings", () => {
    expect(groupsOf("how", true).find((g) => g.name === "Getting around")!.entries.map((e) => e.title)).toEqual(["Auto", "The Crossroads", "Your Bag", 'The "all" buttons', "Settings and offline", "Clothes and colors", "Your farmers"]);
    expect(words("how:all-buttons")).toContain("Fill all troughs Feed, or energy"); // ANIMALUI-4
    expect(words("how:dice-and-life")).toContain("10, 20, 30 or 40. 20 is chosen for two players and 40 for four."); // MISC-24
    expect(words("how:tools")).toContain("The first one you get of each kind is put in use for you."); // SKILL-13
    expect(words("how:guilds")).toContain("Capitals and the dash don't matter."); // GUILD-4
  });

  it("the worked examples are what the game works out", () => {
    const gold = chanceOf(12, 20 - harderBy(stageAt(31)));
    expect(words("how:mining")).toContain(`Mining level 12 with a Gold Pickaxe on stage 31: 39 + 12 + 20 − 20 = ${gold}%.`);
    expect(words("how:fishing")).toContain(`Fishing level 12 with a Gold Fishing pole: 39 + 12 + 12 = ${chanceOf(12, 12)}%.`);
    const s = balance.bosses.scorchibald;
    expect(words("how:fighting")).toContain(`You hit 50 + 5 + 15 − 10 = ${hitChance(5, 15, s.defense)}% of the time, for 4 to 9.`);
    expect(words("how:fighting")).toContain(`It hits 50 + 10 − 5 = ${hitChance(s.offense, 0, 5)}% of the time. Its Belly Bump does 5 to 8, less the 4 your Armor blocks.`);
  });

  it("the real numbers, worked out from the dice", () => {
    expect(words("how:tug-of-war")).toContain("A round is 5 fish"); // MINI-3
    expect(words("how:dig-site")).toContain("6 by 6 tiles of rock, and you get 15 swings"); // MINI-9
    expect(words("how:chop-chop")).toContain("10 for each chop, 50 for each beehive"); // MINI-16
    expect(words("how:mining")).toContain("Coal 05 17% 37%, stage 11 36");
    expect(words("how:mining")).toContain("Necronium Ore 81 4% 100%, stage 102 Never");
    expect(words("how:foraging")).toContain("Honey 11 8% 57%, stage 26 42");
    expect(words("how:fishing")).toContain("Legendary 0.2% 1,000 Peachies");
    expect(words("how:fish-rarity")).toContain("Common 50.26% 12 4.188%, 1 in 24");
    expect(words("how:tools")).toContain("Iron 50 +15% 250");
    expect(words("how:harvest")).toContain("Farming level 1 with a Trusty can: 40% a plant, each day.");
    expect(words("how:stages")).toContain("11 6%"); // STAGE-6
    expect(words("how:skills")).toContain("5 400 1,000"); // SKILL-3: 10 + 20 + 30 + 40
    expect(words("how:skills")).toContain("2 10 1,100 12"); // PLAYER-12, PLAYER-13
    expect(words("how:slots")).toContain("51 or more wins: 50% of spins"); // CASINO-3
    expect(words("how:town-goal")).toContain("4 68"); // COMM-1
    expect(words("how:jobs")).toContain("10 × 2 + 10% = 22 Peachies");
    expect(words("how:animals")).toContain("Milk sells for 20 Peachies and an Egg for 10 Peachies.");
    expect(words("how:plots")).toContain("Plot 3 500 Peachies");
  });

  it("fish: all of them, by set, and which season brings which (FISH-6, FISH-9)", () => {
    for (const id of FISH) expect(linksOf("how:fish-rarity")).toContain(`item:${id}`);
    expect(words("how:seasons")).toContain("which fish are in the pond besides the Core ones");
    expect(words("how:seasons")).toContain("In the pond: the Winter set, with the Mythic Aurora Ray.");
    expect(words("how:seasons")).not.toMatch(/[Ff]ishing,? (mining|is the same)/);
  });
});

describe("LIB-3, LIB-10: how pages are written", () => {
  it("LIB-3: no number is typed into a page: they all come from balance.ts", () => {
    const typed = ["guides.ts", "town.ts", "items.ts", "farm.ts"].flatMap((file) => {
      const source = readFileSync(path.join(src, "wiki", file), "utf8").replace(/^import .*$/gm, "").replace(/^\s*(\/\/|\*|\/\*).*$/gm, "");
      return [...source.matchAll(/["`][^"`\n]*["`]/g)].map(([s]) => s.replace(/\$\{[^}]*\}/g, "")).filter((s) => /\d/.test(s));
    });
    // The rules of counting, of cards, and class names: "level 1", "+1%", "1 to N", a d3 of three things, 10 slots, 21.
    const known = /, 1% for each|fights in 100|defense, 1%|scorchibald-1|gold-medal-1|1 in 3 of|1 in (?!\d)|52 cards|level 1\b|round 1\b|[+]1%|, 1% less|\+1 on your|\bplus 1\b|\bby 1\b|\bbrings? 1\b|\bby 1 every\b|\b1 to |\bgives? 1\b|\b1 \[\[|\b1 fight\b|\b1 fish\b|\b1 find\b|\b1 in \b|1 in 3\b|a d3\b|\ba d2\b|Plot 1\b|10 slots|\bto 21 than\b|\b(a 1|counts 10|ace 11|or 1|than 21|Over 21|over 21|exactly 21)\b|\b1 time\b|\b1 thing\b|1 Peachy|\btakes 1\b|get at least 1\b|comes 1 at|come 1 to|-1`|\.png|A harvest gives 1|get at least 1/g;
    expect(typed.map((s) => s.replace(known, "")).filter((s) => /\d/.test(s))).toEqual([]);
  });

  it("LIB-10: game terms only", () => {
    for (const p of ALL_PAGES) expect(`${p.about} ${wordsOf(p)}`, p.id).not.toMatch(/\b(server|browser|website|web page|database|cache|request|API|app|code (file|base)|sync(ed)?|data)\b/i);
  });

  it("LIB-11: every link goes to a page that exists, and so does every update's and every library icon's", () => {
    const ids = new Set(ALL_PAGES.map((p) => p.id));
    for (const p of ALL_PAGES) for (const to of linksOf(p.id)) expect(ids, `${p.id} → ${to}`).toContain(to);
    for (const { page } of UPDATES.flatMap((u) => u.lines)) if (page) expect(ids).toContain(page);
    for (const [page, to] of Object.entries(LIBRARY_PAGE)) {
      if (!to) continue;
      const { id, part } = splitPart(to);
      expect(ids, page).toContain(id);
      if (part) expect(pageFor(id, true)!.parts.map((p) => p.id), to).toContain(part); // LIB-16
    }
  });

  it("LIB-12: without Beta features, nothing says Delving is there", () => {
    const shown = ALL_PAGES.map((p) => pageFor(p.id, false)).filter((p) => p !== null);
    expect(shown).toHaveLength(ALL_PAGES.length - 5);
    // Marnie's own bio talks of Sasquatch fluff, and always has.
    for (const p of shown) if (p.id !== "person:marnie") expect(`${p.title} ${p.about} ${wordsOf(p)}`, p.id).not.toMatch(/Mosslantern|Delving|dungeon|Sasquatch|Rattlebones|Pond Serpent/);
    expect(isOpen("how:delving", false)).toBe(false);
    expect(search("delving", false)).toEqual([]);
    expect(search("delving", true)[0]!.id).toBe("how:delving");
    expect(groupsOf("monsters", false).map((g) => g.name)).toEqual(["The mine's bosses"]);
    expect(words("item:bone", false)).toContain("Can't be found for now.");
    expect(words("item:bone", true)).toContain("Dropped by Rattlebones every time you win, in Mosslantern Depths.");
    expect(words("how:fighting", false)).toContain("50% + your Combat level");
  });
});

/** The library on its own, as the app holds it. */
function Library({ start }: { start?: string }) {
  const [query, setQuery] = useState("");
  const [id, setId] = useState(start);
  const [group, setGroup] = useState<string | undefined>();
  return id ? <WikiScreen key={id} id={id} group={group} onGroup={setGroup} onOpen={setId} /> : <LibraryScreen query={query} onQuery={setQuery} onOpen={setId} random={() => 0.99} />;
}

describe("LIBUI-1, LIBUI-2: the front page", () => {
  it("Paige and a greeting, the search, then six pictures; no tabs and no Talk", async () => {
    render(<Library />);
    expect(screen.getByTestId("paige-says")).toHaveTextContent(PAIGE.greetings[2]);
    expect(screen.queryByRole("tab")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Talk" })).not.toBeInTheDocument();
    const tiles = within(screen.getByRole("list", { name: "Sections" })).getAllByRole("button");
    expect(tiles.map((t) => t.querySelector("img")!.getAttribute("src"))).toEqual(["how-to-play", "items", "recipes", "people", "places", "monsters"].map((n) => `/icons/menu-lib-${n}.png`));
    const box = screen.getByRole("searchbox", { name: "Search the library" });
    expect(screen.getByTestId("paige-says").compareDocumentPosition(box)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(box.compareDocumentPosition(tiles[0]!)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it("the search finds titles first, then anything a page says, and says where each is from", async () => {
    render(<Library />);
    const box = screen.getByRole("searchbox");
    await userEvent.type(box, "diamond pick");
    const results = () => within(screen.getByRole("list", { name: "Results" })).getAllByRole("button");
    expect(results()[0]).toHaveTextContent("Diamond PickaxeItems · Tools");
    expect(screen.queryByRole("list", { name: "Sections" })).not.toBeInTheDocument();
    await userEvent.clear(box);
    await userEvent.type(box, "no harvesting");
    expect(results().map((r) => r.textContent)).toEqual(expect.arrayContaining([expect.stringContaining("FruitHow to play")]));
    await userEvent.clear(box);
    await userEvent.type(box, "zzz");
    expect(screen.getByRole("status")).toHaveTextContent("Nothing about that.");
    await userEvent.clear(box);
    expect(screen.getByRole("list", { name: "Sections" })).toBeInTheDocument();
    expect(search("trout", false)[0]!.id).toBe("item:trout");
    expect(search("  ", false)).toEqual([]);
  });

  it("a search with a lot in it shows the first ones and says so", async () => {
    render(<Library />);
    await userEvent.type(screen.getByRole("searchbox"), "wood");
    expect(within(screen.getByRole("list", { name: "Results" })).getAllByRole("listitem")).toHaveLength(RESULTS_SHOWN);
    expect(screen.getByRole("status")).toHaveTextContent(`the first ${RESULTS_SHOWN} shown`);
  });
});

describe("LIBUI-3, LIBUI-4: lists and pages", () => {
  it("Items by the Bag's categories, with chips; one opens its page", async () => {
    render(<Library />);
    await userEvent.click(screen.getByRole("button", { name: /^Items/ }));
    const names = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
    expect(names).toEqual(["Money", "Tools", "Fish", "Stone and jewels", "Wood and finds", "Seeds", "Crops", "Animals", "Food", "Magic", "Clothes", "Keepsakes", "Medals"]);
    await userEvent.click(screen.getByRole("button", { name: "Fish" }));
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual(["Fish"]);
    expect(within(screen.getByRole("region", { name: "Fish" })).getAllByRole("button")).toHaveLength(FISH.length);
    await userEvent.click(screen.getByRole("button", { name: "Trout" }));
    expect(screen.getByRole("article", { name: "Trout" })).toHaveTextContent("Items · Fish");
  });

  it("Recipes by where they're made, each opening its item", async () => {
    render(<Library start="section:recipes" />);
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual(["At the workbench", "In the kitchen", "In a smelter", "In a creamery", "On an alchemy stand", "At the magic table"]);
    await userEvent.click(screen.getByRole("button", { name: /^Cheese/ }));
    expect(screen.getByRole("article", { name: "Cheese" })).toBeInTheDocument();
  });

  it("facts first, then its parts; a name in a sentence, a table or a row is a link", async () => {
    render(<Library start="how:fishing" />);
    const article = screen.getByRole("article");
    expect(article.querySelector("dl")!.compareDocumentPosition(screen.getByRole("region", { name: "First: does something bite?" }))).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(screen.getAllByRole("table")[0]).toHaveTextContent("Mythic0.04%5,000 Peachies");
    await userEvent.click(screen.getByRole("button", { name: "Lazy Lure Pond" }));
    expect(screen.getByRole("article", { name: "Lazy Lure Pond" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Rarities and fish sets" }));
    await userEvent.click(screen.getByRole("button", { name: "Aurora Ray" }));
    await userEvent.click(screen.getByRole("button", { name: "Gill Netter" }));
    expect(screen.getByRole("article", { name: "Gill Netter" })).toBeInTheDocument();
  });

  it("LIB-12: a link to a hidden page is only words, and a hidden page says so", () => {
    const shown = render(<Library start="how:delving" />);
    expect(screen.getByRole("status")).toHaveTextContent("This page isn't in the library right now.");
    shown.unmount();
    setOn("beta", true);
    render(<Library start="how:delving" />);
    expect(screen.getByRole("button", { name: "Sasquatch" })).toBeInTheDocument();
  });
});

describe("LIBUI-6: the library icon", () => {
  it("asks only 'Open in library?'; No does nothing, Yes opens the page", async () => {
    const open = vi.fn();
    render(
      <LibraryContext.Provider value={open}>
        <LibraryIcon page="how:mining" />
      </LibraryContext.Provider>,
    );
    const icon = screen.getByRole("button", { name: "Library: How mining works" });
    expect(icon.querySelector("img")).toHaveAttribute("src", "/icons/menu-library.png");
    // LIBUI-9: it looks like a button.
    expect(icon).toHaveTextContent("Library");
    expect(icon.className).toContain("border-2 border-peach-600");
    await userEvent.click(icon);
    expect(screen.getByRole("dialog").textContent).toBe("Open in library?YesNo");
    await userEvent.click(screen.getByRole("button", { name: "No" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(open).not.toHaveBeenCalled();
    await userEvent.click(icon);
    await userEvent.click(screen.getByRole("button", { name: "Yes" }));
    await waitFor(() => expect(open).toHaveBeenCalledWith("how:mining"));
  });
});

const STATS = { energy: { current: 1000, max: 1000 }, health: { current: 10, max: 10 } };
function server(battle: unknown = null) {
  const left = vi.fn();
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    const at = url.replace("/api/v1", "").replace(/\?.*/, "");
    if (at.startsWith("/me/battle") && init?.method === "POST") {
      left(at);
      return Response.json({ battle: null, ran: true, stats: STATS });
    }
    const answers: Record<string, unknown> = {
      "/me": { signedIn: true },
      "/me/character": { character: { userName: "Wren", iconId: "fox", stats: STATS, date: { dayCount: 0, year: 1, month: "sprong", day: 1 } } },
      "/me/farm": { farm: { name: "Wren Farm", iconId: "cottage" } },
      "/me/inventory": { items: [{ itemId: "fishing-pole", quantity: 1 }, { itemId: "sword", quantity: 1 }] },
      "/me/skills": { skills: ["fishing", "mining", "foraging", "farming", "ranching", "combat"].map((skill) => ({ skill, level: 1, xp: 0, xpToNext: 10, chance: 55 })), month: 12 },
      "/me/battle": { battle },
      "/health": { ok: true, db: true },
    };
    if (at in answers) return Response.json(answers[at]);
    throw new Error(`unexpected ${url}`);
  }));
  return { left };
}
const bar = () => within(screen.getByRole("banner"));

describe("LIBUI-5, LIBUI-7: getting around", () => {
  it("LIBUI-7: Fishing's icon opens how fishing works, and Back walks back out to the pond", async () => {
    server();
    render(<App />);
    await screen.findByRole("heading", { name: "Todos" });
    await openPlace("Fishing");
    await userEvent.click(await screen.findByRole("button", { name: "Library: How fishing works" }));
    await userEvent.click(screen.getByRole("button", { name: "Yes" }));
    expect(await screen.findByRole("article", { name: "How fishing works" })).toBeInTheDocument();
    expect(bar().getByRole("heading", { name: "How fishing works" })).toBeInTheDocument();
    await userEvent.click(within(screen.getByRole("article")).getAllByRole("button", { name: "Rarities and fish sets" })[0]!);
    await userEvent.click(screen.getByRole("button", { name: "Aurora Ray" }));
    await userEvent.click(bar().getByRole("button", { name: "Back to Rarities and fish sets" }));
    await userEvent.click(bar().getByRole("button", { name: "Back to How fishing works" }));
    await userEvent.click(bar().getByRole("button", { name: "Back to where you were" }));
    expect(bar().getByRole("heading", { name: "Lazy Lure Pond" })).toBeInTheDocument();
  });

  it("LIBUI-5: the search, a list's chip and how far down it was are there on the way back; walking in starts fresh", async () => {
    server();
    render(<App />);
    await screen.findByRole("heading", { name: "Todos" });
    await openPlace("Shelf Help, Library");
    await userEvent.type(screen.getByRole("searchbox"), "trout");
    await userEvent.click(screen.getByRole("button", { name: /^TroutItems/ }));
    await userEvent.click(bar().getByRole("button", { name: "Back to Shelf Help" }));
    expect(screen.getByRole("searchbox")).toHaveValue("trout");
    await userEvent.clear(screen.getByRole("searchbox"));
    await userEvent.click(screen.getByRole("button", { name: /^Items/ }));
    await userEvent.click(screen.getByRole("button", { name: "Food" }));
    const main = screen.getByRole("main");
    main.scrollTop = 300;
    main.dispatchEvent(new Event("scroll"));
    await userEvent.click(screen.getByRole("button", { name: "Cheese" }));
    expect(main.scrollTop).toBe(0);
    await userEvent.click(bar().getByRole("button", { name: "Back to Items" }));
    expect(screen.getByRole("button", { name: "Food" })).toHaveAttribute("aria-pressed", "true");
    expect(main.scrollTop).toBe(300);
    await userEvent.click(bar().getByRole("button", { name: "Back to Shelf Help" }));
    await userEvent.type(screen.getByRole("searchbox"), "egg");
    await openPlace("Shelf Help, Library");
    expect(screen.getByRole("searchbox")).toHaveValue("");
  });
});

describe("LIBUI-7: a Library button on every page", () => {
  it("only the library's own pages and an admin's have none", () => {
    expect(Object.entries(LIBRARY_PAGE).filter(([, to]) => !to).map(([page]) => page).sort()).toEqual(["admin", "admin-log", "admin-player", "library", "library-topic"]);
    expect(Object.keys(LIBRARY_PAGE).sort()).toEqual(Object.keys(PAGES).sort());
  });

  it("a boss's stage and its fight open the boss's own page, and nothing else does", () => {
    for (const b of BOSSES) {
      expect(isOpen(libraryFor("tunnel", b)!, false)).toBe(true);
      expect([libraryFor("tunnel", b), libraryFor("battle", b), libraryFor("woodland", b)]).toEqual([`monster:${b.id}`, `monster:${b.id}`, "how:foraging"]);
    }
    expect([libraryFor("tunnel", null), libraryFor("battle", null), libraryFor("news", null)]).toEqual(["how:mining", "how:fighting", "place:news"]);
  });

  it("LIBUI-10, LIB-16: the Updater opens at its part, once: Back finds the page as it was left", async () => {
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      return { top: this.dataset.part === "updater" ? 700 : 0, bottom: 0, left: 0, right: 0, width: 0, height: 0, x: 0, y: 0, toJSON: () => ({}) };
    });
    server();
    render(<App />);
    await screen.findByRole("heading", { name: "Todos" });
    await openPlace("Updater");
    await userEvent.click(within(bar().getByTestId("top-bar")).getByRole("button", { name: "Library: Settings and offline" }));
    await userEvent.click(screen.getByRole("button", { name: "Yes" }));
    await screen.findByRole("article", { name: "Settings and offline" });
    const main = screen.getByRole("main");
    await waitFor(() => expect(main.scrollTop).toBe(700));
    main.scrollTop = 120;
    main.dispatchEvent(new Event("scroll"));
    await userEvent.click(within(screen.getByRole("article")).getByRole("button", { name: "The Crossroads" }));
    await userEvent.click(within(bar().getByTestId("top-bar")).getByRole("button", { name: "Back to Settings and offline" }));
    expect(main.scrollTop).toBe(120);
    vi.restoreAllMocks();
  });

  it("on the right of the name, and Back returns to that page", async () => {
    server();
    render(<App />);
    await screen.findByRole("heading", { name: "Todos" });
    for (const [tile, name, button, article] of [["Bag", "Bag", "Library: Your Bag", "Your Bag"], ["Settings", "Settings", "Library: Settings and offline", "Settings and offline"], ["Dice", "Dice", "Library: Dice and Life Counter", "Dice and Life Counter"]] as const) {
      await openPlace(tile);
      const row = within(bar().getByTestId("top-bar"));
      expect(row.getByRole("heading", { name }).compareDocumentPosition(row.getByRole("button", { name: button }))).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
      await userEvent.click(row.getByRole("button", { name: button }));
      await userEvent.click(screen.getByRole("button", { name: "Yes" }));
      expect(await screen.findByRole("article", { name: article })).toBeInTheDocument();
      expect(bar().queryByRole("button", { name: /^Library/ })).not.toBeInTheDocument();
      await userEvent.click(bar().getByRole("button", { name: "Back to where you were" }));
      expect(bar().getByRole("heading", { name })).toBeInTheDocument();
    }
  });

  it("with no connection too, and Back is the game it was opened from", async () => {
    rememberFarmer({ userName: "Wren" });
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new TypeError("offline"))));
    render(<App />);
    await userEvent.click(await screen.findByRole("button", { name: "Dice" }));
    await userEvent.click(bar().getByRole("button", { name: "Library: Dice and Life Counter" }));
    await userEvent.click(screen.getByRole("button", { name: "Yes" }));
    expect(await screen.findByRole("article", { name: "Dice and Life Counter" })).toBeInTheDocument();
    await userEvent.click(bar().getByRole("button", { name: "Back to where you were" }));
    expect(bar().getByRole("heading", { name: "Dice" })).toBeInTheDocument();
  });
});

describe("the wiki's own lists", () => {
  it("pieces: links with the page's title, or other words", () => {
    expect(pieces("Buy [[item:trout]] or [[item:trout|two]].", titleOf)).toEqual([{ text: "Buy " }, { text: "Trout", to: "item:trout" }, { text: " or " }, { text: "two", to: "item:trout" }, { text: "." }]);
  });
  it("COOK-2: a rarer fish isn't cooked", () => {
    expect(pageFor("item:aurora-ray" satisfies `item:${ItemId}`, true)!.parts.some((p) => p.title === "Makes")).toBe(false);
  });
});
