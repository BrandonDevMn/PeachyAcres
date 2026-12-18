import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import App from "../src/App";
import { fillPercent } from "../src/components/StatsRow";
import { ALL_ICONS, statIcon } from "../src/icons";
import { fakePlayerServer } from "./helpers/fakePlayer";

// Covers docs/specs/018-energy-health.md, AC-4 to AC-8 (browser side). AC-1 to AC-3 are in
// backend/tests/routes/energy-health.test.ts.

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));

const bar = () => screen.getByRole("banner");

async function atCrossroads(options?: Parameters<typeof fakePlayerServer>[0]) {
  fakePlayerServer(options);
  render(<App />);
  await screen.findByRole("heading", { name: "Crossroads" });
}

describe("AC-4: every menu screen shows the row", () => {
  it("energy left (blue), health right (green), each with its icon and value", async () => {
    await atCrossroads();
    const check = () => {
      const row = within(bar()).getByTestId("stats-row");
      const [energy, health] = within(row).getAllByRole("meter");
      expect(energy).toHaveAccessibleName("Energy");
      expect(health).toHaveAccessibleName("Health");
      expect(energy!.querySelector("img")?.getAttribute("src")).toBe("/icons/stat-energy.png");
      expect(health!.querySelector("img")?.getAttribute("src")).toBe("/icons/stat-health.png");
      expect(energy).toHaveTextContent("100/100");
      expect(health).toHaveTextContent("10/10");
      expect(within(row).getByTestId("energy-fill").className).toContain("bg-sky-500");
      expect(within(row).getByTestId("health-fill").className).toContain("bg-green-500");
    };
    check();
    await userEvent.click(screen.getByRole("button", { name: /Go to Peachyville/ }));
    check();
    await userEvent.click(within(bar()).getByRole("button", { name: "Open your page" }));
    check();
  });
});

describe("AC-5: the fill is current over maximum", () => {
  it("shows other values", async () => {
    await atCrossroads({ stats: { energy: { current: 3, max: 12 }, health: { current: 7, max: 10 } } });
    expect(screen.getByTestId("energy-fill").style.width).toBe("25%");
    expect(screen.getByTestId("health-fill").style.width).toBe("70%");
    expect(screen.getByRole("meter", { name: "Energy" })).toHaveTextContent("3/12");
  });

  it.each([
    [{ current: 10, max: 10 }, 100],
    [{ current: 0, max: 10 }, 0],
    [{ current: 1, max: 3 }, 33],
    [{ current: 15, max: 10 }, 100],
    [{ current: 0, max: 0 }, 0],
  ])("%o fills %s%", (stat, percent) => {
    expect(fillPercent(stat)).toBe(percent);
  });
});

describe("AC-6: no row off the menus", () => {
  it("not on setup", async () => {
    vi.stubGlobal("fetch", vi.fn(async (url: string) =>
      url === "/api/v1/me" ? Response.json({ error: { code: "not_signed_in", message: "x" } }, { status: 401 }) : Response.json({}),
    ));
    render(<App />);
    await screen.findByRole("button", { name: "Create my farm" });
    expect(screen.queryByTestId("stats-row")).not.toBeInTheDocument();
  });

  it("not on the offline screen", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new TypeError("offline"))));
    render(<App />);
    await screen.findByText("Can't reach the farm");
    expect(screen.queryByTestId("stats-row")).not.toBeInTheDocument();
  });

  it("not when an older server sends no stats", async () => {
    await atCrossroads({ stats: null }); // the field left out
    expect(screen.queryByTestId("stats-row")).not.toBeInTheDocument();
  });
});

describe("AC-7: read aloud", () => {
  it("as Energy, 100 of 100 and Health, 10 of 10", async () => {
    await atCrossroads();
    expect(screen.getByRole("meter", { name: "Energy" })).toHaveAttribute("aria-valuetext", "100 of 100");
    expect(screen.getByRole("meter", { name: "Health" })).toHaveAttribute("aria-valuetext", "10 of 10");
    for (const img of within(screen.getByTestId("stats-row")).getAllByRole("presentation")) expect(img).toHaveAttribute("alt", "");
  });
});

describe("AC-8: the icons", () => {
  it("are listed with the other pixel icons", () => {
    expect(ALL_ICONS).toEqual(expect.arrayContaining(["stat-energy", "stat-health"]));
    expect(statIcon("energy")).toBe("/icons/stat-energy.png");
  });
});
