import { describe, expect, it } from "vitest";
import { NAME_PROBLEM_TEXT, TAKEN_TEXT, cleanName, nameKey, nameProblem } from "../../src/shared/names";

// Covers docs/design/player.md (the shared rules).

describe("PLAYER-4: cleaning", () => {
  it("trims the ends and makes runs of spaces one", () => {
    expect(cleanName("  Sunny   Peach  ")).toBe("Sunny Peach");
    expect(cleanName("Tab\tName")).toBe("Tab Name");
    expect(nameKey("  Bramble   FARM ")).toBe("bramble farm");
  });
});

describe("PLAYER-4: the rules", () => {
  it.each(["Bob", "Sunny Peach 42", "Jenny's Farm", "Anne-Marie", "Zoë", "Peña Farm", "Müller", "Twenty chars exactly"])("%s is fine", (name) => {
    expect(nameProblem(name)).toBeNull();
  });

  it.each([
    ["Jo", "length"],
    ["A name that is far too long", "length"],
    ["Peach 🍑", "characters"],
    ["Farm!", "characters"],
    ["<b>hi</b>", "characters"],
    ["- ' -", "characters"],
    ["Big Fuck Farm", "rude"],
    ["S h i t", "rude"],
    ["fu-ck", "rude"],
    ["Bïtch", "rude"],
  ] as const)("%s: %s", (name, problem) => {
    expect(nameProblem(name)).toBe(problem);
  });

  it("ordinary words that hide a short one stay fine", () => {
    expect([nameProblem("Grass Acres"), nameProblem("Peacock Farm"), nameProblem("Shiitake Grove")]).toEqual([null, null, null]);
  });

  it("the words the player sees", () => {
    expect(NAME_PROBLEM_TEXT).toEqual({ length: "3 to 20 characters", characters: "Letters, numbers, spaces, - and ' only", rude: "Please pick a different name" });
    expect(TAKEN_TEXT).toBe("That name is taken");
  });
});
