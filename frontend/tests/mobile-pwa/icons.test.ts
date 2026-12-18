import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// Covers docs/specs/001-mobile-pwa.md, AC-1 (icon sizes) and rule 5.

const publicDir = path.resolve(import.meta.dirname, "../../public");

function pngSize(file: string) {
  const buf = readFileSync(path.join(publicDir, file));
  const signature = buf.subarray(0, 8).toString("hex");
  return { signature, width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

describe("AC-1: icon files", () => {
  it.each([
    ["apple-touch-icon.png", 180],
    ["icon-192.png", 192],
    ["icon-512.png", 512],
    ["icon-512-maskable.png", 512],
  ])("%s is a %i pixel square PNG", (file, size) => {
    const png = pngSize(file);
    expect(png.signature).toBe("89504e470d0a1a0a");
    expect(png.width).toBe(size);
    expect(png.height).toBe(size);
  });
});
