import { describe, expect, it } from "vitest";
import { guildCode, readCode, shownCode } from "../../src/game/guilds";

// Covers docs/design/guilds.md (pure logic).

describe("GUILD-4: codes", () => {
  it("8 characters without look-alikes, shown in two halves", () => {
    let i = 0;
    const code = guildCode((max) => i++ % max);
    expect(code).toBe("ABCDEFGH");
    expect(shownCode(code)).toBe("ABCD-EFGH");
    const all = new Set(Array.from({ length: 31 }, (_, n) => guildCode(() => n)[0]));
    expect(all.size).toBe(31);
    for (const lookalike of "01OIL") expect(all.has(lookalike)).toBe(false);
  });

  it("reads what's typed or pasted, whatever the case, dashes and spaces", () => {
    expect([" abcd-efgh ", "ABCD EFGH", "abcdefgh"].map(readCode)).toEqual(["ABCDEFGH", "ABCDEFGH", "ABCDEFGH"]);
    expect(["", "ABC", "ABCD-EFGHJ", 5, null].map(readCode)).toEqual([null, null, null, null, null]);
  });
});
