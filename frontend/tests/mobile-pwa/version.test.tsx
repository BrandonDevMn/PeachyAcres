import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import AppShell from "../../src/components/AppShell";
import { APP_VERSION } from "../../src/version";

// Covers docs/specs/001-mobile-pwa.md, rule 10 and AC-13: the version shows next to the title.

describe("AC-13: version number", () => {
  it("starts at 0.01 and has two decimals", () => {
    expect(APP_VERSION).toMatch(/^\d+\.\d{2}$/);
  });

  it("shows next to the title in the top bar", () => {
    render(<AppShell>x</AppShell>);
    const banner = screen.getByRole("banner");
    expect(banner).toHaveTextContent(`Peachy Acres`);
    expect(screen.getByText(`v${APP_VERSION}`)).toBeInTheDocument();
    expect(banner).toContainElement(screen.getByText(`v${APP_VERSION}`));
  });

  it("leaves the title's accessible name alone and is not a control", () => {
    render(<AppShell>x</AppShell>);
    expect(screen.getByRole("heading", { name: "Peachy Acres" })).toBeInTheDocument();
    expect(screen.getByText(`v${APP_VERSION}`).closest("button")).toBeNull();
  });

  it("is v0.01 for the first release with a version number", () => {
    expect(APP_VERSION).toBe("0.01");
  });
});
