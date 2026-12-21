import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import App from "../src/App";
import { MONTH_NAMES, formatDate, hudDate, spokenDate } from "../src/calendar";
import { ALL_ICONS, monthIcon } from "../src/icons";
import { fakePlayerServer } from "./helpers/fakePlayer";
import { viaMenu } from "./helpers/nav";

// Covers docs/design/time.md (browser side). AC-1 to AC-3 are in
// backend/tests/game/calendar.test.ts and backend/tests/routes/calendar.test.ts.

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));

const bar = () => screen.getByRole("banner");

async function atCrossroads(options?: Parameters<typeof fakePlayerServer>[0]) {
  fakePlayerServer(options);
  render(<App />);
  await screen.findByRole("heading", { name: "Crossroads" });
}

describe("TIME-3: the date above the menu name, on every menu", () => {
  it("shows the month icon and (docs/ux/app-shell.md) Spring 1 in the footer, under the page", async () => {
    await atCrossroads();
    const check = () => {
      const line = within(screen.getByRole("contentinfo")).getByTestId("game-date");
      expect(line).toHaveTextContent("Spring 1");
      expect(line.querySelector("img")?.getAttribute("src")).toBe("/icons/month-sprong.png");
      expect(within(bar()).queryByTestId("game-date")).not.toBeInTheDocument();
      expect(within(bar()).queryByText("Peachy Acres")).not.toBeInTheDocument();
    };
    check();
    await userEvent.click(screen.getByRole("button", { name: /Go to Peachyville/ }));
    check();
    await viaMenu("You");
    check();
  });
});

describe("TIME-3: each month has its own icon and name; long years show in full", () => {
  it.each([
    [{ dayCount: 35, year: 1, month: "soomer", day: 6 }, "Summer 6", "soomer", "Summer 6, Year 1"],
    [{ dayCount: 179, year: 2, month: "fumble", day: 30 }, "Fall 30", "fumble", "Fall 30, Year 2"],
    [{ dayCount: 11_999, year: 100, month: "winturr", day: 30 }, "Winter 30", "winturr", "Winter 30, Year 100"],
  ])("%o reads %s", async (date, text, month, spoken) => {
    await atCrossroads({ date });
    const line = within(screen.getByRole("contentinfo")).getByTestId("game-date");
    expect(line).toHaveTextContent(text);
    expect(line).toHaveAccessibleName(spoken); // the year is read aloud
    expect(line.querySelector("img")?.getAttribute("src")).toBe(`/icons/month-${month}.png`);
  });

  it("names the four months", () => {
    expect(Object.values(MONTH_NAMES)).toEqual(["Spring", "Summer", "Fall", "Winter"]);
    expect(formatDate({ dayCount: 0, year: 1, month: "sprong", day: 1 })).toBe("Spring 01, Year 01");
    expect(hudDate({ dayCount: 0, year: 1, month: "sprong", day: 1 })).toBe("Spring · Day 1 · Year 1");
  });
});

describe("SHELL-12: without the menu bar, Peachy Acres stays", () => {
  it("on setup", async () => {
    vi.stubGlobal("fetch", vi.fn(async (url: string) =>
      url === "/api/v1/me" ? Response.json({ error: { code: "not_signed_in", message: "x" } }, { status: 401 }) : Response.json({}),
    ));
    render(<App />);
    await screen.findByRole("button", { name: "Create my farm" });
    expect(screen.getByTestId("wordmark")).toHaveTextContent("Peachy Acres"); // docs/ux/design-system.md
    expect(screen.queryByTestId("game-date")).not.toBeInTheDocument();
  });

  it("and when an older server sends no date, the HUD leaves the date line out", async () => {
    await atCrossroads({ date: null });
    expect(within(bar()).getByRole("heading", { name: "Crossroads" })).toBeInTheDocument();
    expect(screen.queryByTestId("game-date")).not.toBeInTheDocument();
  });
});

describe("TIME-3: read aloud", () => {
  it("as Spring 1, Year 1", async () => {
    await atCrossroads();
    expect(within(screen.getByRole("contentinfo")).getByTestId("game-date")).toHaveAccessibleName("Spring 1, Year 1");
    expect(spokenDate({ dayCount: 11_999, year: 100, month: "winturr", day: 30 })).toBe("Winter 30, Year 100");
  });
});

describe("TIME-3: the month icons", () => {
  it("are listed with the other pixel icons", () => {
    expect(ALL_ICONS).toEqual(expect.arrayContaining(["month-sprong", "month-soomer", "month-fumble", "month-winturr"]));
    expect(monthIcon("fumble")).toBe("/icons/month-fumble.png");
  });
});

describe("TIME-2: real season names", () => {
  it("one shared list, used by the app; the ids stay", async () => {
    const { MONTH_NAMES: SHARED } = await import("@shared/months");
    expect(SHARED).toEqual({ sprong: "Spring", soomer: "Summer", fumble: "Fall", winturr: "Winter" });
    expect(MONTH_NAMES).toBe(SHARED);
  });
});
