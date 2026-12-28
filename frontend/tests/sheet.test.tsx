import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import Sheet, { sheetBody, sheetList } from "../src/components/Sheet";

// Covers docs/ux/design-system.md DS-10 and DS-21: where the shared pop-up sits, and that it fits.

describe("DS-10: the pop-up covers the whole screen", () => {
  it("is outside the page, whose slide-in animation would pin it to the page instead", () => {
    render(
      <main className="screen-step">
        <Sheet labelledBy="t" onClosed={() => {}}>{() => <h2 id="t">Hello</h2>}</Sheet>
      </main>,
    );
    expect(screen.getByRole("dialog", { name: "Hello" })).toBeInTheDocument();
    expect(within(screen.getByRole("main")).queryByRole("dialog")).not.toBeInTheDocument();
  });
});

describe("DS-21: a pop-up never leaves the screen", () => {
  it("is as tall as the space inside the safe areas at most, and scrolls", () => {
    render(<Sheet labelledBy="t" onClosed={() => {}}>{() => <h2 id="t">Hello</h2>}</Sheet>);
    expect(screen.getByRole("dialog")).toHaveClass("max-h-full", "overflow-y-auto", "flex-col");
    expect(screen.getByTestId("dialog-backdrop").className).toMatch(/pt-\[calc\(var\(--safe-top,env\(safe-area-inset-top\)\).*pb-\[calc\(var\(--safe-bottom,env\(safe-area-inset-bottom\)\)/);
  });

  it("a long list gives way and scrolls by itself, so the title and the buttons stay", () => {
    expect(sheetBody.split(" ")).toEqual(expect.arrayContaining(["min-h-0", "flex-col"]));
    expect(sheetList.split(" ")).toEqual(expect.arrayContaining(["min-h-0", "overflow-y-auto"]));
  });
});
