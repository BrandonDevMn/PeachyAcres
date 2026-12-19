import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "../src/App";
import { CROSSROADS, PLAYER_PAGE } from "../src/menus";

// Covers docs/specs/006-player-page-menu-info.md, AC-1 to AC-6.

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));

function fakeServer() {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      if (url === "/api/v1/me") return Response.json({ signedIn: true });
      if (url === "/api/v1/me/character") return Response.json({ character: { userName: "SunnyPeach42", iconId: "fox" } });
      if (url === "/api/v1/me/farm") return Response.json({ farm: { name: "Bramble Farm", iconId: "cottage" } });
      if (url === "/api/v1/health") return Response.json({ ok: true, db: true });
      throw new Error(`unexpected ${url}`);
    }),
  );
}

afterEach(() => vi.unstubAllGlobals());

async function atCrossroads() {
  fakeServer();
  render(<App />);
  await screen.findByText("Good morning, farmer!");
  return screen.getByRole("banner");
}

describe("AC-1: your icon opens your page", () => {
  it("shows your page (its content: Profile, Settings, More coming soon.)", async () => {
    await atCrossroads();
    await userEvent.click(screen.getByRole("button", { name: "You" }));
    expect(within(screen.getByRole("banner")).getByRole("heading", { name: "SunnyPeach42" })).toBeInTheDocument();
    expect(screen.getByText("More coming soon.")).toBeInTheDocument();
  });
});

describe("AC-2 and AC-7: your page's top bar (spec 031: the You tab)", () => {
  it("your name as the title, the You tab selected, no back button", async () => {
    await atCrossroads();
    await userEvent.click(screen.getByRole("button", { name: "You" }));
    const pageBar = screen.getByRole("banner");
    expect(within(pageBar).getByRole("heading", { name: "SunnyPeach42" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "You" })).toHaveAttribute("aria-current", "page");
    expect(within(pageBar).queryByRole("button", { name: /Back to/ })).not.toBeInTheDocument();
    // Tapping the tab again keeps you on your page.
    await userEvent.click(screen.getByRole("button", { name: "You" }));
    expect(within(screen.getByRole("banner")).getByRole("heading", { name: "SunnyPeach42" })).toBeInTheDocument();
  });
});

describe("AC-3 and AC-8: back to the Crossroads (spec 031: the Explore tab)", () => {
  it("the Explore tab returns to the Crossroads", async () => {
    await atCrossroads();
    await userEvent.click(screen.getByRole("button", { name: "You" }));
    await userEvent.click(screen.getByRole("button", { name: "Explore" }));
    expect(within(screen.getByRole("banner")).getByRole("heading", { name: "Crossroads" })).toBeInTheDocument();
  });
});

describe("AC-4: the menu icon explains the menu", () => {
  it("on the Crossroads", async () => {
    const bar = await atCrossroads();
    await userEvent.click(within(bar).getByRole("button", { name: "About the Crossroads" }));
    const dialog = screen.getByRole("dialog", { name: "Crossroads" });
    expect(dialog).toHaveTextContent(CROSSROADS.info);
    expect(CROSSROADS.info).toBe(
      "The Crossroads is the heart of Peachy Acres. Paths from here will lead to every part of your farm and beyond. New paths are coming soon.",
    );
  });

  it("on your page", async () => {
    await atCrossroads();
    await userEvent.click(screen.getByRole("button", { name: "You" }));
    await userEvent.click(within(screen.getByRole("banner")).getByRole("button", { name: "About your page" }));
    const dialog = screen.getByRole("dialog", { name: "Your page" });
    expect(dialog).toHaveTextContent(PLAYER_PAGE.info);
    expect(PLAYER_PAGE.info).toBe(
      "This is your page. Soon you will see your farmer and your farm here, and change your name and pictures.",
    );
  });
});

describe("AC-5: closing the pop-up", () => {
  async function openInfo() {
    const bar = await atCrossroads();
    await userEvent.click(within(bar).getByRole("button", { name: "About the Crossroads" }));
    return screen.getByRole("dialog");
  }

  it("Got it", async () => {
    const dialog = await openInfo();
    await userEvent.click(within(dialog).getByRole("button", { name: "Got it" }));
    // The sheet slides down first (spec 014), then goes away.
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("tapping outside, but not tapping inside", async () => {
    const dialog = await openInfo();
    await userEvent.click(within(dialog).getByText(CROSSROADS.info));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    await userEvent.click(screen.getByTestId("dialog-backdrop"));
    // The sheet slides down first (spec 014), then goes away.
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("Escape, and other keys do nothing", async () => {
    await openInfo();
    await userEvent.keyboard("a");
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    // The sheet slides down first (spec 014), then goes away.
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });
});

describe("AC-6: tap targets", () => {
  it("every button in the top bars and the pop-up is at least 44 x 44 points", async () => {
    const bar = await atCrossroads();
    const check = (scope: HTMLElement) => {
      for (const b of within(scope).getAllByRole("button")) {
        expect(b.className, b.getAttribute("aria-label") ?? b.textContent ?? "").toContain("min-h-11");
        expect(b.className).toContain("min-w-11");
      }
    };
    check(bar);
    await userEvent.click(within(bar).getByRole("button", { name: "About the Crossroads" }));
    check(screen.getByRole("dialog"));
    await userEvent.click(screen.getByRole("button", { name: "Got it" }));
    await userEvent.click(screen.getByRole("button", { name: "You" }));
    check(screen.getByRole("banner"));
  });
});
