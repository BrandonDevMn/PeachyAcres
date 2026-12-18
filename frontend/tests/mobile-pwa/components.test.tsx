import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AppShell from "../../src/components/AppShell";
import InstallHint from "../../src/components/InstallHint";
import OfflineScreen from "../../src/components/OfflineScreen";
import RotatePrompt from "../../src/components/RotatePrompt";
import UpdateBanner from "../../src/components/UpdateBanner";

// Covers docs/specs/001-mobile-pwa.md, AC-3, AC-4, AC-6, AC-7, AC-8, AC-10.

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

describe("AC-3 and AC-4: AppShell", () => {
  it("shows the game title and the page content", () => {
    render(
      <AppShell>
        <p>hello farm</p>
      </AppShell>,
    );
    expect(screen.getByRole("heading", { name: "Peachy Acres" })).toBeInTheDocument();
    expect(screen.getByText("hello farm")).toBeInTheDocument();
  });

  it("AC-3: pads the top bar below the Dynamic Island", () => {
    render(<AppShell>x</AppShell>);
    expect(screen.getByRole("banner").className).toContain("pt-[env(safe-area-inset-top)]");
  });

  it("AC-3: pads the bottom menu above the home indicator", () => {
    render(<AppShell>x</AppShell>);
    expect(screen.getByRole("navigation").className).toContain("pb-[env(safe-area-inset-bottom)]");
  });

  it("AC-4: every menu button is at least 44 x 44 points", () => {
    render(<AppShell>x</AppShell>);
    const buttons = screen.getAllByRole("button");
    expect(buttons.length).toBeGreaterThan(0);
    for (const b of buttons) {
      expect(b.className).toContain("min-h-11");
      expect(b.className).toContain("min-w-11");
    }
  });
});

describe("AC-6: OfflineScreen", () => {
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

describe("AC-8: RotatePrompt", () => {
  it("asks only on touch phones that are turned sideways", () => {
    const { matchMedia } = stubMatchMedia(false);
    render(<RotatePrompt />);
    const query = String(matchMedia.mock.calls[0]?.[0] ?? "");
    expect(query).toContain("orientation: landscape");
    expect(query).toContain("pointer: coarse");
    expect(query).toContain("max-height");
  });

  it("shows nothing when the phone is upright", () => {
    stubMatchMedia(false);
    render(<RotatePrompt />);
    expect(screen.queryByText("Please rotate your phone")).not.toBeInTheDocument();
  });

  it("covers the app when the phone is sideways", () => {
    stubMatchMedia(true);
    render(<RotatePrompt />);
    expect(screen.getByRole("alert")).toHaveTextContent("Please rotate your phone");
    expect(screen.getByRole("alert").className).toContain("fixed");
    expect(screen.getByRole("alert").className).toContain("inset-0");
  });

  it("appears and disappears as the phone is turned", () => {
    const { emit } = stubMatchMedia(false);
    render(<RotatePrompt />);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();

    fireEvent.focus(document.body);
    emit(true);
    return screen.findByRole("alert").then(() => {
      emit(false);
      return vi.waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
    });
  });

  it("stops listening when removed", () => {
    const { mql } = stubMatchMedia(false);
    const { unmount } = render(<RotatePrompt />);
    unmount();
    expect(mql.removeEventListener).toHaveBeenCalledTimes(1);
  });

  it("shows nothing where the browser cannot report orientation", () => {
    vi.stubGlobal("matchMedia", undefined);
    render(<RotatePrompt />);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    vi.unstubAllGlobals();
  });
});

describe("AC-7: InstallHint", () => {
  beforeEach(() => {
    vi.spyOn(window.navigator, "userAgent", "get").mockReturnValue(IPHONE_UA);
    stubMatchMedia(false);
  });

  it("explains Share, then Add to Home Screen, in a normal iPhone browser tab", () => {
    render(<InstallHint />);
    expect(screen.getByText(/Add to Home Screen/)).toBeInTheDocument();
    expect(screen.getByText(/Share/)).toBeInTheDocument();
  });

  it("is hidden once the game is installed", () => {
    stubMatchMedia(true);
    render(<InstallHint />);
    expect(screen.queryByText(/Add to Home Screen/)).not.toBeInTheDocument();
  });

  it("is hidden on browsers that are not iOS", () => {
    vi.spyOn(window.navigator, "userAgent", "get").mockReturnValue("Mozilla/5.0 (Windows NT 10.0) Chrome/130");
    render(<InstallHint />);
    expect(screen.queryByText(/Add to Home Screen/)).not.toBeInTheDocument();
  });

  it("can be dismissed, stays dismissed, and the button is at least 44 x 44 points", async () => {
    const { unmount } = render(<InstallHint />);
    const button = screen.getByRole("button", { name: "Dismiss" });
    expect(button.className).toContain("min-h-11");
    expect(button.className).toContain("min-w-11");

    await userEvent.click(button);
    expect(screen.queryByText(/Add to Home Screen/)).not.toBeInTheDocument();

    unmount();
    render(<InstallHint />);
    expect(screen.queryByText(/Add to Home Screen/)).not.toBeInTheDocument();
  });
});

describe("AC-10: UpdateBanner", () => {
  it("tells the player a new version is ready", () => {
    render(<UpdateBanner onReload={() => {}} />);
    expect(screen.getByRole("status")).toHaveTextContent("A new version is ready");
  });

  it("reloads when tapped, with a button at least 44 x 44 points", async () => {
    const onReload = vi.fn();
    render(<UpdateBanner onReload={onReload} />);
    const button = screen.getByRole("button", { name: "Reload" });
    expect(button.className).toContain("min-h-11");
    expect(button.className).toContain("min-w-11");
    await userEvent.click(button);
    expect(onReload).toHaveBeenCalledTimes(1);
  });
});
