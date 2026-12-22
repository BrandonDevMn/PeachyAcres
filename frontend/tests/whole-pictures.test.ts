import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { crc32 } from "node:zlib";
import { describe, expect, it } from "vitest";

// ART-2 (docs/ux/art.md): a cut-off picture shows only its first rows, with no error anywhere.

const publicDir = path.resolve(import.meta.dirname, "../public");
const pngs = (readdirSync(publicDir, { recursive: true }) as string[]).filter((f) => f.endsWith(".png"));

/** Why a PNG is broken, or null: every chunk is all there with the right checksum, up to the end mark. */
function problem(buf: Buffer): string | null {
  if (buf.toString("latin1", 1, 4) !== "PNG") return "not a PNG";
  for (let i = 8; i < buf.length; ) {
    if (i + 12 > buf.length) return "cut off";
    const length = buf.readUInt32BE(i);
    const end = i + 8 + length;
    if (end + 4 > buf.length) return "cut off";
    if (crc32(buf.subarray(i + 4, end)) !== buf.readUInt32BE(end)) return "damaged";
    if (buf.toString("latin1", i + 4, i + 8) === "IEND") return null;
    i = end + 4;
  }
  return "no end";
}

describe("ART-2: every picture the game serves is whole", () => {
  it("no PNG in public/ is cut off or damaged", () => {
    expect(pngs.length).toBeGreaterThan(200);
    expect(pngs.map((f) => [f, problem(readFileSync(path.join(publicDir, f)))]).filter(([, why]) => why)).toEqual([]);
  });

  it("knows a broken one", () => {
    const whole = readFileSync(path.join(publicDir, "icons/item-axe.png"));
    expect(problem(whole)).toBeNull();
    expect(problem(whole.subarray(0, whole.length - 20))).toBe("cut off");
    expect(problem(Buffer.from("nonsense"))).toBe("not a PNG");
    const bent = Buffer.from(whole);
    bent[60]! ^= 1;
    expect(problem(bent)).toBe("damaged");
  });
});
