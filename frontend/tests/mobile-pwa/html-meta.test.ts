import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// Covers docs/specs/001-mobile-pwa.md, AC-2.

const html = readFileSync(path.resolve(import.meta.dirname, "../../index.html"), "utf8");
const doc = new DOMParser().parseFromString(html, "text/html");
const meta = (name: string) => doc.querySelector(`meta[name="${name}"]`)?.getAttribute("content");
const link = (rel: string) => doc.querySelector(`link[rel="${rel}"]`)?.getAttribute("href");

describe("AC-2: index.html tags", () => {
  it("sets a mobile viewport that extends under the Dynamic Island and home indicator", () => {
    const viewport = meta("viewport") ?? "";
    expect(viewport).toContain("width=device-width");
    expect(viewport).toContain("initial-scale=1");
    expect(viewport).toContain("viewport-fit=cover");
  });

  it("stops pinch zoom", () => {
    expect(meta("viewport")).toContain("maximum-scale=1");
  });

  it("sets the theme color", () => {
    expect(meta("theme-color")).toBe("#c4552f");
  });

  it("marks the page as a Home Screen web app with a translucent status bar", () => {
    expect(meta("apple-mobile-web-app-capable")).toBe("yes");
    expect(meta("apple-mobile-web-app-status-bar-style")).toBe("black-translucent");
    expect(meta("apple-mobile-web-app-title")).toBe("Peachy Acres");
  });

  it("links the Apple touch icon and the manifest", () => {
    expect(link("apple-touch-icon")).toBe("/apple-touch-icon.png");
    expect(link("manifest")).toBe("/manifest.json");
  });

  it("keeps the page title", () => {
    expect(doc.title).toBe("Peachy Acres");
  });
});
