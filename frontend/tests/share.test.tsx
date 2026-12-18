import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "../src/App";
import ShareButton, { FEEDBACK_MS } from "../src/components/ShareButton";
import { fakePlayerServer } from "./helpers/fakePlayer";

// Covers docs/specs/016-share.md, AC-1 to AC-6.

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));

const realShare = Object.getOwnPropertyDescriptor(navigator, "share");
const realClipboard = Object.getOwnPropertyDescriptor(navigator, "clipboard");

function setNavigator(name: "share" | "clipboard", value: unknown) {
  Object.defineProperty(navigator, name, { value, configurable: true, writable: true });
}

afterEach(() => {
  vi.useRealTimers();
  for (const [name, desc] of [["share", realShare], ["clipboard", realClipboard]] as const) {
    if (desc) Object.defineProperty(navigator, name, desc);
    else delete (navigator as unknown as Record<string, unknown>)[name];
  }
});

const shareButton = () => screen.getByRole("button", { name: /Share Peachy Acres|Link copied|Couldn't share/ });

describe("AC-1: on your page", () => {
  it("sits below the rows, at least 44 points tall", async () => {
    fakePlayerServer();
    render(<App />);
    await screen.findByRole("heading", { name: "Crossroads" });
    await userEvent.click(within(screen.getByRole("banner")).getByRole("button", { name: "Open your page" }));
    const buttons = within(screen.getByRole("main")).getAllByRole("button");
    expect(buttons.at(-1)).toHaveTextContent("Share Peachy Acres");
    expect(buttons.at(-1)!.className).toContain("min-h-11");
  });
});

describe("AC-2 and AC-6: the share sheet", () => {
  it("gets the title, invite and the site's plain link", async () => {
    const share = vi.fn(async () => undefined);
    setNavigator("share", share);
    render(<ShareButton />);
    await userEvent.click(shareButton());
    expect(share).toHaveBeenCalledWith({
      title: "Peachy Acres",
      text: "Come farm with me in Peachy Acres! 🍑",
      url: `${window.location.origin}/`,
    });
    expect(shareButton()).toHaveTextContent("Share Peachy Acres");
  });
});

describe("AC-3: closing the sheet", () => {
  it("shows no error", async () => {
    setNavigator("share", vi.fn(async () => Promise.reject(new DOMException("closed", "AbortError"))));
    render(<ShareButton />);
    await userEvent.click(shareButton());
    expect(shareButton()).toHaveTextContent("Share Peachy Acres");
  });

  it("but a real failure says Couldn't share", async () => {
    setNavigator("share", vi.fn(async () => Promise.reject(new Error("nope"))));
    render(<ShareButton />);
    await userEvent.click(shareButton());
    expect(shareButton()).toHaveTextContent("Couldn't share");
  });
});

describe("AC-4: no share sheet", () => {
  it("copies the invite and link, shows Link copied for 2 seconds", async () => {
    setNavigator("share", undefined);
    const writeText = vi.fn(async () => undefined);
    setNavigator("clipboard", { writeText });
    vi.useFakeTimers({ shouldAdvanceTime: true });
    render(<ShareButton />);
    await userEvent.click(shareButton());
    expect(writeText).toHaveBeenCalledWith(`Come farm with me in Peachy Acres! 🍑 ${window.location.origin}/`);
    expect(shareButton()).toHaveTextContent("Link copied");
    act(() => vi.advanceTimersByTime(FEEDBACK_MS));
    await waitFor(() => expect(shareButton()).toHaveTextContent("Share Peachy Acres"));
  });
});

describe("AC-5: copying fails too", () => {
  it("shows Couldn't share", async () => {
    setNavigator("share", undefined);
    setNavigator("clipboard", { writeText: vi.fn(async () => Promise.reject(new Error("denied"))) });
    render(<ShareButton />);
    await userEvent.click(shareButton());
    expect(shareButton()).toHaveTextContent("Couldn't share");
  });
});

describe("Edge case: tapping again while the sheet is open", () => {
  it("does nothing", async () => {
    let finish = () => {};
    const share = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)));
    setNavigator("share", share);
    render(<ShareButton />);
    await userEvent.click(shareButton());
    await userEvent.click(shareButton());
    expect(share).toHaveBeenCalledTimes(1);
    await act(async () => finish());
  });
});
