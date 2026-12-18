import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "../src/App";
import { YOUR_PAGE_HINT_KEY, hintSeen, markHintSeen } from "../src/pwa/hints";
import { fakePlayerServer } from "./helpers/fakePlayer";
import { readFileSync } from "node:fs";
import path from "node:path";

// Covers docs/specs/015-tap-hints.md, AC-1 to AC-6.

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));

beforeEach(() => window.localStorage.clear());

const bar = () => screen.getByRole("banner");
const hint = () => screen.queryByTestId("your-page-hint");

async function atCrossroads() {
  fakePlayerServer();
  render(<App />);
  await screen.findByRole("heading", { name: "Crossroads" });
}

describe("AC-1: both top-bar icons look like buttons", () => {
  it("have the white ring and shadow on every menu", async () => {
    await atCrossroads();
    const check = () => {
      for (const img of within(bar()).getAllByRole("img")) {
        expect(img.className).toContain("ring-2");
        expect(img.className).toContain("ring-white");
        expect(img.className).toContain("shadow-md");
      }
    };
    check();
    await userEvent.click(screen.getByRole("button", { name: /Go to Peachyville/ }));
    check();
  });
});

describe("AC-2: the first visit", () => {
  it("shows Tap to see your page under your icon", async () => {
    await atCrossroads();
    expect(hint()).toHaveTextContent("Tap to see your page");
    // In the page, above the first row, so it never covers one (edge cases).
    expect(screen.getByRole("main").firstElementChild).toBe(hint());
    expect(hint()!.className).toContain("hint-bubble");
    expect(hint()!.className).toContain("min-h-11");
  });
});

describe("AC-3: opening your page retires it", () => {
  it("by the icon, for good", async () => {
    await atCrossroads();
    await userEvent.click(within(bar()).getByRole("button", { name: "Open your page" }));
    expect(window.localStorage.getItem(YOUR_PAGE_HINT_KEY)).toBe("seen");
    await userEvent.click(screen.getByRole("button", { name: "Back to the Crossroads" }));
    await screen.findByRole("heading", { name: "Crossroads" });
    expect(hint()).not.toBeInTheDocument();
  });

  it("by the bubble, which opens your page too", async () => {
    await atCrossroads();
    await userEvent.click(hint()!);
    expect(await screen.findByRole("heading", { name: "SunnyPeach42" })).toBeInTheDocument();
    expect(hintSeen()).toBe(true);
  });

  it("and it stays gone after a reload", async () => {
    markHintSeen();
    await atCrossroads();
    expect(hint()).not.toBeInTheDocument();
  });
});

describe("AC-4: only on the Crossroads", () => {
  it("not on other menus", async () => {
    await atCrossroads();
    await userEvent.click(screen.getByRole("button", { name: /Go to Peachyville/ }));
    expect(hint()).not.toBeInTheDocument();
  });

  it("not on setup or the offline screen", async () => {
    vi.stubGlobal("fetch", vi.fn(async (url: string) =>
      url === "/api/v1/me" ? Response.json({ error: { code: "not_signed_in", message: "x" } }, { status: 401 }) : Response.json({}),
    ));
    render(<App />);
    await screen.findByRole("button", { name: "Create my farm" });
    expect(hint()).not.toBeInTheDocument();
  });

  it("not when the farm is closed", async () => {
    fakePlayerServer({ db: false });
    render(<App />);
    await screen.findByText("The farm is closed. Try again soon.");
    expect(hint()).not.toBeInTheDocument();
  });
});

describe("AC-5: storage failing", () => {
  it("reads as not seen and saving does not throw", () => {
    const broken = () => {
      throw new Error("blocked");
    };
    expect(hintSeen(broken)).toBe(false);
    expect(() => markHintSeen(broken)).not.toThrow();
  });

  it("the hint still works for the session", async () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    await atCrossroads();
    expect(hint()).toBeInTheDocument();
    await userEvent.click(hint()!);
    await userEvent.click(await screen.findByRole("button", { name: "Back to the Crossroads" }));
    await screen.findByRole("heading", { name: "Crossroads" });
    expect(hint()).not.toBeInTheDocument();
  });
});

describe("AC-6: Reduce Motion", () => {
  it("the bubble only fades in, without moving", () => {
    const css = readFileSync(path.join(import.meta.dirname, "../src/index.css"), "utf8");
    const reduced = css.slice(css.indexOf("@media (prefers-reduced-motion: reduce)"));
    expect(reduced).toMatch(/\.hint-bubble\s*{\s*animation: peachy-fade-in/);
    expect(css).toMatch(/\.hint-bubble\s*{\s*animation: hint-in/);
  });
});
