import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "../src/App";
import { shareGame } from "../src/share";
import { fakePlayerServer } from "./helpers/fakePlayer";
import { openPlace } from "./helpers/nav";

// Covers docs/design/account.md, "Inviting a friend".

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));

const realShare = Object.getOwnPropertyDescriptor(navigator, "share");
const realClipboard = Object.getOwnPropertyDescriptor(navigator, "clipboard");

function setNavigator(name: "share" | "clipboard", value: unknown) {
  Object.defineProperty(navigator, name, { value, configurable: true, writable: true });
}

afterEach(() => {
  for (const [name, desc] of [["share", realShare], ["clipboard", realClipboard]] as const) {
    if (desc) Object.defineProperty(navigator, name, desc);
    else delete (navigator as unknown as Record<string, unknown>)[name];
  }
});

const LINK = `${window.location.origin}/`;

describe("ACCOUNT-15, SHELL-14: the launcher's Share tile", () => {
  it("opens the share sheet, closes the launcher and stays on the page; Profile has no share button", async () => {
    const share = vi.fn(async () => undefined);
    fakePlayerServer();
    render(<App />);
    await screen.findByRole("heading", { name: "Todos" });
    setNavigator("share", share);
    await openPlace("Profile");
    expect(within(screen.getByRole("main")).queryByRole("button", { name: /Share/ })).not.toBeInTheDocument();
    await openPlace("Share");
    expect(share).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Open The Crossroads" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Profile" })).toBeInTheDocument();
  });

  it("a failure shows in a toast", async () => {
    fakePlayerServer();
    render(<App />);
    await screen.findByRole("heading", { name: "Todos" });
    setNavigator("share", vi.fn(async () => Promise.reject(new Error("nope"))));
    await openPlace("Share");
    expect(await screen.findByTestId("toast")).toHaveTextContent("Couldn't share");
  });
});

describe("ACCOUNT-15, ACCOUNT-17: what's shared", () => {
  it("is only the site's plain link: no title and no message", async () => {
    const share = vi.fn(async () => undefined);
    const toast = vi.fn();
    setNavigator("share", share);
    await shareGame(toast);
    expect(share).toHaveBeenCalledWith({ url: LINK });
    expect(toast).not.toHaveBeenCalled();
  });
});

describe("ACCOUNT-16: when sharing doesn't happen", () => {
  it("closing the sheet says nothing", async () => {
    const toast = vi.fn();
    setNavigator("share", vi.fn(async () => Promise.reject(new DOMException("closed", "AbortError"))));
    await shareGame(toast);
    expect(toast).not.toHaveBeenCalled();
  });

  it("with no share sheet, copies the link", async () => {
    const toast = vi.fn();
    const writeText = vi.fn(async () => undefined);
    setNavigator("share", undefined);
    setNavigator("clipboard", { writeText });
    await shareGame(toast);
    expect(writeText).toHaveBeenCalledWith(LINK);
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ text: "Link copied" }));
  });

  it("copying fails too", async () => {
    const toast = vi.fn();
    setNavigator("share", undefined);
    setNavigator("clipboard", { writeText: vi.fn(async () => Promise.reject(new Error("denied"))) });
    await shareGame(toast);
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ text: "Couldn't share" }));
  });

  it("a second tap while the sheet is open does nothing", async () => {
    let finish = () => {};
    const share = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)));
    setNavigator("share", share);
    const first = shareGame(vi.fn());
    await shareGame(vi.fn());
    expect(share).toHaveBeenCalledTimes(1);
    finish();
    await first;
  });
});
