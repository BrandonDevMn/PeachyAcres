import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AppShell from "../../src/components/AppShell";
import OfflineScreen from "../../src/components/OfflineScreen";

// docs/tech/frontend.md FE-10, FE-13.

const IPHONE_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1";

function stubMatchMedia(matches: boolean) {
  const listeners = new Set<(e: { matches: boolean }) => void>();
  const mql = {
    matches,
    addEventListener: vi.fn((_: string, l: (e: { matches: boolean }) => void) => listeners.add(l)),
    removeEventListener: vi.fn((_: string, l: (e: { matches: boolean }) => void) => listeners.delete(l)),
  };
  const matchMedia = vi.fn((_query: string) => mql);
  vi.stubGlobal("matchMedia", matchMedia);
  return { mql, matchMedia, emit: (m: boolean) => listeners.forEach((l) => l({ matches: m })) };
}

beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());

describe("FE-10: AppShell", () => {
  it("shows the game title and the page content", () => {
    render(
      <AppShell>
        <p>hello farm</p>
      </AppShell>,
    );
    expect(screen.getByRole("heading", { name: "Peachy Acres" })).toBeInTheDocument();
    expect(screen.getByText("hello farm")).toBeInTheDocument();
  });

  it("FE-10: keeps the top bar below the Dynamic Island (a terracotta strip the safe area's height)", () => {
    render(<AppShell>x</AppShell>);
    const strip = within(screen.getByRole("banner")).getByTestId("status-strip");
    expect(strip.className).toContain("h-[var(--safe-top,env(safe-area-inset-top))]");
    expect(strip.className).toContain("bg-peach-600");
  });

  it("FE-10: pads the bottom of the content area above the home indicator", () => {
    render(<AppShell>x</AppShell>);
    expect(screen.getByRole("main").className).toContain("pb-[calc(var(--safe-bottom,env(safe-area-inset-bottom))+1rem)]");
  });

  it("has no bottom menu and no controls of its own", () => {
    render(<AppShell>x</AppShell>);
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});

describe("FE-13: OfflineScreen", () => {
  it("explains that the farm cannot be reached", () => {
    render(<OfflineScreen onRetry={() => {}} />);
    expect(screen.getByText("Can't reach the farm")).toBeInTheDocument();
  });

  it("has a retry button that calls back, at least 44 x 44 points", async () => {
    const onRetry = vi.fn();
    render(<OfflineScreen onRetry={onRetry} />);
    const button = screen.getByRole("button", { name: "Try again" });
    expect(button.className).toContain("min-h-11");
    expect(button.className).toContain("min-w-11");
    await userEvent.click(button);
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});

