import { describe, expect, it } from "vitest";
import {
  ADJECTIVES,
  ICON_IDS,
  MAX_NUMBER,
  NOUNS,
  isIconId,
  isValidName,
  makeName,
  nameKey,
} from "../../src/game/character";

// Covers docs/specs/003-character-creation.md, rules 2, 4 and 5 (pure logic), AC-2 and AC-6.

describe("word lists and icons (spec 003)", () => {
  it("has 40 adjectives, 40 nouns, numbers up to 999 and 21 icons, with no repeats", () => {
    expect(new Set(ADJECTIVES).size).toBe(40);
    expect(new Set(NOUNS).size).toBe(40);
    expect(MAX_NUMBER).toBe(999);
    expect(new Set(ICON_IDS).size).toBe(21);
  });

  it("leaves out the three look-alike portraits", () => {
    for (const id of ["mermaid", "princess", "elf"]) expect(isIconId(id)).toBe(false);
  });
});

describe("makeName (AC-2)", () => {
  it("joins the picked adjective, noun and number", () => {
    const picks = [33, 25, 41]; // Sunny, Peach, 42
    expect(makeName(() => picks.shift()!)).toBe("SunnyPeach42");
  });

  it("covers both ends of every range", () => {
    expect(makeName(() => 0)).toBe("AmberAcorn1");
    expect(makeName((max) => max - 1)).toBe("BraveWillow999");
  });

  it("always makes a valid name", () => {
    let seed = 7;
    const rand = (max: number) => {
      seed = (seed * 1103515245 + 12345) % 2 ** 31;
      return seed % max;
    };
    for (let i = 0; i < 500; i++) expect(isValidName(makeName(rand))).toBe(true);
  });
});

describe("isValidName (AC-6)", () => {
  it("accepts names from the lists", () => {
    expect(isValidName("SunnyPeach42")).toBe(true);
    expect(isValidName("MossyBadger817")).toBe(true);
    expect(isValidName("AmberAcorn1")).toBe(true);
  });

  it("rejects the wrong shape", () => {
    for (const bad of ["", "SunnyPeach", "SunnyPeach0", "SunnyPeach042", "SunnyPeach1000", "sunnyPeach4", "Sunny Peach4", "SunnyPeach4!", "Sunny"]) {
      expect(isValidName(bad), bad).toBe(false);
    }
  });

  it("rejects words that are not on the lists", () => {
    expect(isValidName("GrumpyPeach4")).toBe(false);
    expect(isValidName("SunnyDragon4")).toBe(false);
    expect(isValidName("PeachSunny4")).toBe(false);
  });
});

describe("nameKey and isIconId", () => {
  it("ignores case for uniqueness", () => {
    expect(nameKey("SunnyPeach42")).toBe(nameKey("sunnypeach42"));
  });

  it("knows the 21 icon ids and nothing else", () => {
    for (const id of ICON_IDS) expect(isIconId(id)).toBe(true);
    expect(isIconId("dragon")).toBe(false);
    expect(isIconId(3)).toBe(false);
  });
});
