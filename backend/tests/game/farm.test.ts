import { describe, expect, it } from "vitest";
import { FARM_ICON_IDS, FARM_WORDS, PLACE_WORDS, isFarmIconId, isValidFarmName, makeFarmName } from "../../src/game/farm";

// Covers docs/specs/004-farm-setup.md, rules 2, 4 and 5 (pure logic), AC-2 and AC-6.

describe("farm word lists and icons (spec 004)", () => {
  it("has 60 words, 8 place words and 4 icons, with no repeats", () => {
    expect(new Set(FARM_WORDS).size).toBe(60);
    expect(new Set(PLACE_WORDS).size).toBe(8);
    expect(FARM_ICON_IDS).toEqual(["cottage", "tech-dome", "swamp-hut", "desert-oasis"]);
  });
});

describe("makeFarmName (AC-2)", () => {
  it("joins a word and a place word with a space", () => {
    const picks = [3, 0]; // Bramble Farm
    expect(makeFarmName(() => picks.shift()!)).toBe("Bramble Farm");
    expect(makeFarmName(() => 0)).toBe("Apple Farm");
    expect(makeFarmName((max) => max - 1)).toBe("Yarrow Grove");
  });

  it("always makes a valid name", () => {
    let seed = 3;
    const rand = (max: number) => {
      seed = (seed * 1103515245 + 12345) % 2 ** 31;
      return seed % max;
    };
    for (let i = 0; i < 300; i++) expect(isValidFarmName(makeFarmName(rand))).toBe(true);
  });
});

describe("isValidFarmName (AC-6)", () => {
  it("accepts listed words only, in order, with one space", () => {
    expect(isValidFarmName("Juniper Ranch")).toBe(true);
    for (const bad of ["", "Juniper", "Juniper  Ranch", "Ranch Juniper", "juniper ranch", "Juniper Ranch Farm", "Dragon Farm", "Juniper Castle", "My Real Name"]) {
      expect(isValidFarmName(bad), bad).toBe(false);
    }
  });
});

describe("isFarmIconId", () => {
  it("knows the 4 icons and nothing else", () => {
    for (const id of FARM_ICON_IDS) expect(isFarmIconId(id)).toBe(true);
    expect(isFarmIconId("castle")).toBe(false);
    expect(isFarmIconId(1)).toBe(false);
  });
});
