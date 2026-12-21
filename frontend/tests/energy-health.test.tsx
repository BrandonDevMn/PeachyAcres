import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import App from "../src/App";
import { ALL_ICONS, statIcon } from "../src/icons";
import { fakePlayerServer } from "./helpers/fakePlayer";
import { viaMenu } from "./helpers/nav";

// Covers docs/design/player.md (browser side). AC-1 to AC-3 are in
// backend/tests/routes/energy-health.test.ts.

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));

const bar = () => screen.getByRole("banner");

async function atCrossroads(options?: Parameters<typeof fakePlayerServer>[0]) {
  fakePlayerServer(options);
  render(<App />);
  await screen.findByRole("heading", { name: "Crossroads" });
}

describe("PLAYER-10: every menu screen shows the row", () => {
  it("energy left (blue), health right (green), each with its icon and value", async () => {
    await atCrossroads();
    const check = () => {
      const row = within(screen.getByRole("contentinfo")).getByTestId("stats-row"); // docs/ux/app-shell.md: the footer
      const [energy, health] = within(row).getAllByRole("meter");
      expect(energy).toHaveAccessibleName("Energy");
      expect(health).toHaveAccessibleName("Health");
      expect(energy!.querySelector("img")?.getAttribute("src")).toBe("/icons/stat-energy.png");
      expect(health!.querySelector("img")?.getAttribute("src")).toBe("/icons/stat-health.png");
      expect(energy).toHaveTextContent("100/100");
      expect(health).toHaveTextContent("10/10");
    };
    check();
    await userEvent.click(screen.getByRole("button", { name: /Go to Peachyville/ }));
    check();
    await viaMenu("You");
    check();
  });
});

describe("PLAYER-10: current over maximum, as numbers", () => {
  // docs/ux/app-shell.md: the footer shows the numbers, without bars.
  it("shows other values", async () => {
    await atCrossroads({ stats: { energy: { current: 3, max: 12 }, health: { current: 7, max: 10 } } });
    expect(screen.getByRole("meter", { name: "Energy" })).toHaveTextContent("3/12");
    expect(screen.getByRole("meter", { name: "Energy" })).toHaveAttribute("aria-valuenow", "3");
    expect(screen.getByRole("meter", { name: "Health" })).toHaveTextContent("7/10");
  });
});

describe("PLAYER-10: no row off the menus", () => {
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
    expect(screen.queryByRole("meter")).not.toBeInTheDocument();
  });
});

describe("PLAYER-10: read aloud", () => {
  it("as Energy, 100 of 100 and Health, 10 of 10", async () => {
    await atCrossroads();
    expect(screen.getByRole("meter", { name: "Energy" })).toHaveAttribute("aria-valuetext", "100 of 100");
    expect(screen.getByRole("meter", { name: "Health" })).toHaveAttribute("aria-valuetext", "10 of 10");
    for (const img of within(screen.getByTestId("stats-row")).getAllByRole("presentation")) expect(img).toHaveAttribute("alt", "");
  });
});

describe("PLAYER-10: the icons", () => {
  it("are listed with the other pixel icons", () => {
    expect(ALL_ICONS).toEqual(expect.arrayContaining(["stat-energy", "stat-health"]));
    expect(statIcon("energy")).toBe("/icons/stat-energy.png");
  });
});
