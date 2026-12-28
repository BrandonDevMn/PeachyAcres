import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// docs/tech/frontend.md FE-1.

const publicDir = path.resolve(import.meta.dirname, "../../public");
const manifest = JSON.parse(readFileSync(path.join(publicDir, "manifest.json"), "utf8")) as {
  name: string;
  short_name: string;
  id: string;
  start_url: string;
  scope: string;
  display: string;
  orientation: string;
  theme_color: string;
  background_color: string;
  icons: { src: string; sizes: string; type: string; purpose?: string }[];
};

describe("FE-1: web app manifest", () => {
  it("names the app", () => {
    expect(manifest.name).toBe("Peachy Acres");
    expect(manifest.short_name).toBe("Peachy Acres");
  });

  it("opens standalone from the site root with a stable id", () => {
    expect(manifest.display).toBe("standalone");
    expect(manifest.start_url).toBe("/");
    expect(manifest.scope).toBe("/");
    expect(manifest.id).toBe("/");
  });

  it("may be turned either way (LAYOUT-2)", () => {
    expect(manifest.orientation).toBe("any");
  });

  it("uses the warm peach and cream colors", () => {
    expect(manifest.theme_color).toBe("#c4552f");
    // Peach since docs/tech/frontend.md: the launch screen and the strip under the web view.
    expect(manifest.background_color).toBe("#c4552f");
  });

  it("lists 192 and 512 pixel icons, including a maskable one", () => {
    const find = (sizes: string, purpose: string) =>
      manifest.icons.find((i) => i.sizes === sizes && (i.purpose ?? "any") === purpose);
    expect(find("192x192", "any")).toBeDefined();
    expect(find("512x512", "any")).toBeDefined();
    expect(find("512x512", "maskable")).toBeDefined();
  });

  it("only references icon files that exist, as PNG", () => {
    for (const icon of manifest.icons) {
      expect(icon.type).toBe("image/png");
      expect(existsSync(path.join(publicDir, icon.src))).toBe(true);
    }
  });
});
