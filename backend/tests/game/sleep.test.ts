import { describe, expect, it } from "vitest";
import { SLEEP_DAYS, afterSleep } from "../../src/game/sleep";

// Covers docs/specs/022-sleep.md rule 3 (pure logic).

describe("Rule 3: sleeping", () => {
  it("moves one day and fills energy and health to their maximums", () => {
    expect(SLEEP_DAYS).toBe(1);
    expect(afterSleep({ dayCount: 29, energy: 0, energyMax: 100, health: 3, healthMax: 10 })).toEqual({
      dayCount: 30,
      energy: 100,
      energyMax: 100,
      health: 10,
      healthMax: 10,
    });
  });

  it("works when already full, and for older characters with energy max 10", () => {
    expect(afterSleep({ dayCount: 0, energy: 10, energyMax: 10, health: 10, healthMax: 10 })).toMatchObject({ dayCount: 1, energy: 10 });
  });
});
