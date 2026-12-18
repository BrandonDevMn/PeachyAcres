import { describe, expect, it } from "vitest";
import { CROPS, isCropId, isReady, readyAt, secondsRemaining } from "../../src/game/crops";

// Covers docs/specs/001-farming.md, AC-5.

const T0 = 1_700_000_000_000;

describe("crop data", () => {
  it("defines the placeholder starter crops from the spec", () => {
    expect(CROPS.radish.growSeconds).toBe(300);
    expect(CROPS.carrot.growSeconds).toBe(1800);
    expect(CROPS.potato.growSeconds).toBe(7200);
  });

  it("keys each crop by its own id", () => {
    for (const [key, crop] of Object.entries(CROPS)) {
      expect(crop.id).toBe(key);
    }
  });
});

describe("isCropId", () => {
  it("accepts known crops", () => {
    expect(isCropId("radish")).toBe(true);
  });

  it("rejects unknown crops and inherited object keys", () => {
    expect(isCropId("banana")).toBe(false);
    expect(isCropId("toString")).toBe(false);
    expect(isCropId("")).toBe(false);
  });
});

describe("readyAt", () => {
  it("is planted time plus grow time", () => {
    expect(readyAt(T0, "radish")).toBe(T0 + 300_000);
  });
});

describe("AC-5: readiness", () => {
  it("is not ready one millisecond before the grow time", () => {
    expect(isReady(T0, "radish", T0 + 300_000 - 1)).toBe(false);
  });

  it("is ready at exactly the grow time", () => {
    expect(isReady(T0, "radish", T0 + 300_000)).toBe(true);
  });

  it("stays ready long after the grow time (crops do not spoil)", () => {
    expect(isReady(T0, "radish", T0 + 10 * 24 * 3600 * 1000)).toBe(true);
  });

  it("is not ready the instant it is planted", () => {
    expect(isReady(T0, "potato", T0)).toBe(false);
  });
});

describe("secondsRemaining", () => {
  it("counts down from the full grow time", () => {
    expect(secondsRemaining(T0, "radish", T0)).toBe(300);
  });

  it("rounds partial seconds up", () => {
    expect(secondsRemaining(T0, "radish", T0 + 299_001)).toBe(1);
  });

  it("is zero when ready and never negative", () => {
    expect(secondsRemaining(T0, "radish", T0 + 300_000)).toBe(0);
    expect(secondsRemaining(T0, "radish", T0 + 999_999_999)).toBe(0);
  });
});
