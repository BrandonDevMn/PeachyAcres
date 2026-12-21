import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { plotsOf } from "./helpers/fakePlots";
import App, { CALM_NIGHT_MS, NIGHT_MS } from "../src/App";
import { dateFromDayCount } from "../src/calendar";
import { ALL_ICONS } from "../src/icons";
import { readFileSync } from "node:fs";
import path from "node:path";

// Covers docs/design/time.md (browser side). AC-3 and AC-4 are in
// backend/tests/routes/sleep.test.ts.

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));

type Server = { dayCount: number; energy: number; sleeps: number; failSleep?: boolean };

function fakeServer(start: Partial<Server> = {}): Server {
  const s: Server = { dayCount: 0, energy: 30, sleeps: 0, ...start };
  const stats = () => ({ energy: { current: s.energy, max: 100 }, health: { current: 10, max: 10 } });
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      if (url === "/api/v1/me") return Response.json({ signedIn: true });
      if (url === "/api/v1/me/character")
        return Response.json({ character: { userName: "SunnyPeach42", iconId: "fox", stats: stats(), date: dateFromDayCount(s.dayCount) } });
      if (url === "/api/v1/me/farm") return Response.json({ farm: { name: "Bramble Farm", iconId: "cottage" } });
      if (url === "/api/v1/health") return Response.json({ ok: true, db: true });
      if (url === "/api/v1/me/inventory") return Response.json({ items: [] });
      if (url === "/api/v1/me/plots") return Response.json(plotsOf([]));
      if (url === "/api/v1/me/field")
        return Response.json({ slots: Array.from({ length: 10 }, (_, i) => ({ slot: i + 1, crop: null, wateredDays: 0, wateredToday: false, ripe: false })) });
      if (url === "/api/v1/me/sleep" && init?.method === "POST") {
        if (s.failSleep) return new Response("", { status: 500 });
        s.sleeps++;
        s.dayCount++;
        s.energy = 100;
        return Response.json({ stats: stats(), date: dateFromDayCount(s.dayCount) });
      }
      throw new Error(`unexpected ${url}`);
    }),
  );
  return s;
}

function reduceMotion(on: boolean) {
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: on && q.includes("reduce"), media: q, addEventListener() {}, removeEventListener() {} }));
}

const bar = () => screen.getByRole("banner");

async function atFarm() {
  render(<App />);
  await screen.findByRole("heading", { name: "Crossroads" });
  await userEvent.click(screen.getByRole("button", { name: /Go to Bramble Farm/ }));
  await screen.findByRole("heading", { name: "Bramble Farm" });
}

describe("TIME-4: the Sleep row", () => {
  it("shows on the farm page with the bed icon; the pop-up mentions sleep", async () => {
    fakeServer();
    await atFarm();
    const row = within(screen.getByRole("list", { name: "Farm" })).getAllByRole("button")[1]!; // after Plots (docs/design/farming.md), then the Mailbox (docs/design/community.md)
    expect(row).toHaveTextContent("Sleep");
    expect(row).toHaveTextContent("Rest until tomorrow");
    expect(row.querySelector("img")?.getAttribute("src")).toBe("/icons/menu-sleep.png");
    expect(screen.queryByText("Coming soon")).not.toBeInTheDocument();
    await userEvent.click(within(bar()).getByRole("button", { name: "About your farm" }));
    expect(screen.getByRole("dialog", { name: "Bramble Farm" })).toHaveTextContent("Sleep here to get your energy and health back.");
  });
});

describe("SLEEPUI-1: the confirm sheet", () => {
  it("names tomorrow; Not now closes it and nothing changes", async () => {
    const server = fakeServer({ dayCount: 29 });
    await atFarm();
    await userEvent.click(screen.getByRole("button", { name: /Sleep/ }));
    const sheet = screen.getByRole("dialog", { name: "Sleep until tomorrow?" });
    expect(sheet).toHaveTextContent("Your energy and health fill up, and it becomes Summer · Day 1 · Year 1.");
    expect(within(sheet).getByRole("button", { name: "Sleep" }).className).toContain("bg-peach-600");
    await userEvent.click(within(sheet).getByRole("button", { name: "Not now" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(screen.queryByTestId("night")).not.toBeInTheDocument();
    expect(server.sleeps).toBe(0);
  });
});

describe("SLEEPUI-2, SLEEPUI-3: the night, then the morning", () => {
  it("about 2 seconds of night, then Good morning with the new date; Start the day goes back to the farm", async () => {
    reduceMotion(false);
    const server = fakeServer({ dayCount: 0, energy: 30 });
    await atFarm();
    await userEvent.click(screen.getByRole("button", { name: /Sleep/ }));
    const started = Date.now();
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Sleep" }));
    const night = await screen.findByTestId("night");
    expect(night.querySelectorAll(".star").length).toBeGreaterThan(10);
    expect(night.querySelector("img")?.getAttribute("src")).toBe("/icons/game-moon.png");
    expect(night.querySelectorAll(".zzz")).toHaveLength(3);
    const morning = await screen.findByTestId("morning", {}, { timeout: 4000 });
    expect(Date.now() - started).toBeGreaterThanOrEqual(NIGHT_MS - 100);
    expect(screen.queryByTestId("night")).not.toBeInTheDocument();
    expect(within(morning).getByRole("heading", { name: "Good morning!" })).toBeInTheDocument();
    expect(morning).toHaveTextContent("Spring · Day 2 · Year 1"); // docs/ux/sleep.md
    expect(server.sleeps).toBe(1);
    await userEvent.click(within(morning).getByRole("button", { name: "Start the day" }));
    expect(screen.queryByTestId("morning")).not.toBeInTheDocument();
    expect(within(bar()).getByRole("heading", { name: "Bramble Farm" })).toBeInTheDocument();
    expect(within(screen.getByRole("contentinfo")).getByTestId("game-date")).toHaveTextContent("Spring 2"); // docs/ux/app-shell.md: the footer
    expect(screen.getByRole("meter", { name: "Energy" })).toHaveTextContent("100/100");
  });

  it("SLEEPUI-4: a failed sleep shows the offline screen", async () => {
    reduceMotion(true);
    fakeServer({ failSleep: true });
    await atFarm();
    await userEvent.click(screen.getByRole("button", { name: /Sleep/ }));
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Sleep" }));
    expect(await screen.findByText("Can't reach the farm")).toBeInTheDocument();
    expect(screen.queryByTestId("night")).not.toBeInTheDocument();
  });
});

describe("SLEEPUI-3, TIME-6: a new month opens a new pond", () => {
  it("sleeping from Spring 30 opens Sizzlewater Pond", async () => {
    reduceMotion(true);
    fakeServer({ dayCount: 29 });
    await atFarm();
    await userEvent.click(screen.getByRole("button", { name: /Sleep/ }));
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Sleep" }));
    await userEvent.click(await screen.findByRole("button", { name: "Start the day" }));
    await userEvent.click(screen.getByRole("button", { name: "Home" }));
    await userEvent.click(await screen.findByRole("button", { name: /Go fishing/ }));
    expect(within(bar()).getByRole("heading", { name: "Sizzlewater Pond" })).toBeInTheDocument();
  });
});

describe("SLEEPUI-2: Reduce Motion", () => {
  it("no twinkle or float, and a shorter night", async () => {
    const css = readFileSync(path.join(import.meta.dirname, "../src/index.css"), "utf8");
    const calm = css.slice(css.indexOf("@media (prefers-reduced-motion: reduce)"));
    expect(calm).toMatch(/\.star,\s*\.zzz\s*{\s*animation: none;/);
    expect(CALM_NIGHT_MS).toBeLessThan(NIGHT_MS);
    reduceMotion(true);
    fakeServer();
    await atFarm();
    await userEvent.click(screen.getByRole("button", { name: /Sleep/ }));
    const started = Date.now();
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Sleep" }));
    await screen.findByTestId("morning");
    expect(Date.now() - started).toBeLessThan(NIGHT_MS);
  });
});

describe("SLEEPUI-2: the icons", () => {
  it("bed and moon are listed", () => {
    expect(ALL_ICONS).toEqual(expect.arrayContaining(["menu-sleep", "game-moon"]));
  });

  it("the date helper matches the server's rule", () => {
    expect(dateFromDayCount(119)).toEqual({ dayCount: 119, year: 1, month: "winturr", day: 30 });
    expect(dateFromDayCount(120)).toEqual({ dayCount: 120, year: 2, month: "sprong", day: 1 });
  });
});
