import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import InstallGate from "../../src/components/InstallGate";
import { isLocalHost, shouldShowInstallGate } from "../../src/pwa/install";

// docs/tech/frontend.md FE-3: the install gate (component and helpers). How it's wired into the
// app is in tests/App.test.tsx.

const IPHONE_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1";
const ANDROID_UA = "Mozilla/5.0 (Linux; Android 15; Pixel 9) Chrome/130 Mobile Safari/537.36";

describe("isLocalHost (FE-3)", () => {
  it("is true for the local dev server", () => {
    expect(isLocalHost("localhost")).toBe(true);
    expect(isLocalHost("127.0.0.1")).toBe(true);
    expect(isLocalHost("[::1]")).toBe(true);
  });

  it("is false for the live site and look-alikes", () => {
    expect(isLocalHost("peachyacres.2cgyzybd7r.workers.dev")).toBe(false);
    expect(isLocalHost("localhost.evil.example")).toBe(false);
    expect(isLocalHost("")).toBe(false);
  });
});

describe("FE-3: shouldShowInstallGate", () => {
  const live = "peachyacres.2cgyzybd7r.workers.dev";

  it("gates a phone in a browser tab on the live site (FE-3)", () => {
    expect(shouldShowInstallGate({ isPhone: true, standalone: false, hostname: live })).toBe(true);
  });

  it("does not gate an installed app (FE-3)", () => {
    expect(shouldShowInstallGate({ isPhone: true, standalone: true, hostname: live })).toBe(false);
  });

  it("does not gate desktops and other non-phones (FE-3)", () => {
    expect(shouldShowInstallGate({ isPhone: false, standalone: false, hostname: live })).toBe(false);
  });

  it("does not gate local dev, and nothing else (FE-3)", () => {
    expect(shouldShowInstallGate({ isPhone: true, standalone: false, hostname: "localhost" })).toBe(false);
    expect(shouldShowInstallGate({ isPhone: true, standalone: false, hostname: "example.com" })).toBe(true);
  });
});

describe("FE-3: InstallGate", () => {
  it("has the headline and a Home Screen line (FE-3)", () => {
    vi.spyOn(window.navigator, "userAgent", "get").mockReturnValue(IPHONE_UA);
    render(<InstallGate />);
    expect(screen.getByRole("heading", { level: 1, name: "Peachy Acres plays as an app" })).toBeInTheDocument();
    expect(screen.getByText(/Add it to your Home Screen/)).toBeInTheDocument();
  });

  it("lists the iPhone steps on an iPhone (FE-3)", () => {
    vi.spyOn(window.navigator, "userAgent", "get").mockReturnValue(IPHONE_UA);
    render(<InstallGate />);
    const steps = screen.getAllByRole("listitem").map((li) => li.textContent);
    expect(steps).toHaveLength(5);
    expect(steps[0]).toMatch(/Safari/);
    expect(steps[1]).toMatch(/Share/);
    expect(steps[2]).toMatch(/Add to Home Screen/);
    expect(steps[3]).toMatch(/Open as Web App/);
    expect(steps[4]).toMatch(/from your Home Screen/);
    expect(screen.queryByText(/Install app/)).not.toBeInTheDocument();
  });

  it("lists the Android steps on Android (FE-3)", () => {
    vi.spyOn(window.navigator, "userAgent", "get").mockReturnValue(ANDROID_UA);
    render(<InstallGate />);
    const steps = screen.getAllByRole("listitem").map((li) => li.textContent);
    expect(steps).toHaveLength(4);
    expect(steps[0]).toMatch(/Chrome/);
    expect(steps[1]).toMatch(/menu/);
    expect(steps[2]).toMatch(/Install app/);
    expect(steps[3]).toMatch(/from your Home screen/);
    expect(screen.queryByText(/Share/)).not.toBeInTheDocument();
  });

  it("has no controls, so nothing can miss the 44 x 44 point minimum (FE-3)", () => {
    vi.spyOn(window.navigator, "userAgent", "get").mockReturnValue(IPHONE_UA);
    render(<InstallGate />);
    expect(screen.queryAllByRole("button")).toHaveLength(0);
    expect(screen.queryAllByRole("link")).toHaveLength(0);
  });

  it("scrolls by itself so the locked page never hides steps", () => {
    vi.spyOn(window.navigator, "userAgent", "get").mockReturnValue(IPHONE_UA);
    const { container } = render(<InstallGate />);
    const root = container.firstElementChild as HTMLElement;
    expect(root.className).toContain("overflow-y-auto");
    expect(root.className).toContain("overscroll-contain");
    expect(root.className).toContain("env(safe-area-inset-top)");
    expect(root.className).toContain("env(safe-area-inset-bottom)");
  });
});

describe("FE-3: app icon on the install page", () => {
  it("shows the app icon above the headline as rounded decoration, not a control", () => {
    vi.spyOn(window.navigator, "userAgent", "get").mockReturnValue(IPHONE_UA);
    const { container } = render(<InstallGate />);
    const icon = container.querySelector("img");
    expect(icon).not.toBeNull();
    expect(icon?.getAttribute("src")).toBe("/icon-512.png");
    expect(icon?.getAttribute("alt")).toBe("");
    expect(icon?.className).toContain("rounded-[22%]");
    expect(icon?.closest("button, a")).toBeNull();
    const headline = screen.getByRole("heading", { name: "Peachy Acres plays as an app" });
    expect(icon?.compareDocumentPosition(headline)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });
});
