import { render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, it } from "vitest";
import AutoArrows from "../src/components/AutoArrows";

it("ACT-15: Auto's arrows point the way they turn, clockwise", () => {
  render(<AutoArrows turning />);
  const d = screen.getByTestId("auto-arrows").querySelector("path")!.getAttribute("d")!;
  // Both arcs are drawn clockwise (an arc's sweep flag is 1) and end at their arrowhead's corner.
  expect([...d.matchAll(/a8 8 0 0 (\d)/g)].map((m) => m[1])).toEqual(["1", "1"]);
  expect(d).toContain("L20 9M20 4v5h-5");
  expect(d).toContain("L4 15M4 20v-5h5");
  const css = readFileSync(path.join(import.meta.dirname, "../src/index.css"), "utf8");
  expect(css).toMatch(/@keyframes auto-turn \{\s*to \{ transform: rotate\(360deg\); \}/);
});
