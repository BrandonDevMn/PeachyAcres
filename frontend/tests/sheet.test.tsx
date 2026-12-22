import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import Sheet from "../src/components/Sheet";

// Covers docs/ux/design-system.md DS-10: where the shared pop-up sits.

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
