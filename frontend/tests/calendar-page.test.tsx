import { render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { FieldSlot, GameDate, TownJob } from "@shared/types";
import App from "../src/App";
import CalendarScreen from "../src/components/CalendarScreen";
import { comingUp, daysToRipe } from "../src/comingUp";
import { forgetKnown } from "../src/known";
import { fakePlayerServer } from "./helpers/fakePlayer";
import { openPlace } from "./helpers/nav";

// Covers docs/ux/calendar.md.

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));

const fall = (day: number): GameDate => ({ dayCount: 59 + day, year: 1, month: "fumble", day });
const slot = (over: Partial<FieldSlot> = {}): FieldSlot => ({ slot: 1, crop: "pumpkin", wateredDays: 0, wateredToday: false, ripe: false, ...over });
const job = (over: Partial<TownJob> = {}): TownJob => ({ id: "j1", person: "gill", itemId: "trout", quantity: 10, pay: 100, daysLeft: 3, ...over });

function server(slots: FieldSlot[], jobs: TownJob[]) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      if (url === "/api/v1/me/plots") return Response.json({ plots: [{ plot: 1 }, { plot: 2 }] });
      if (url === "/api/v1/me/field") return Response.json({ slots });
      if (url === "/api/v1/me/field?plot=2") return Response.json({ slots: [slot({ wateredDays: 8 })], plot: 2 });
      if (url === "/api/v1/me/jobs") return Response.json({ jobs, hearts: [] });
      throw new Error(`unexpected ${url}`);
    }),
  );
}

beforeEach(() => forgetKnown());

describe("CAL-3, FARM-7: when a crop will be ripe", () => {
  it("counts the waterings left, and one more night once today's is done", () => {
    expect(daysToRipe(slot())).toBe(10);
    expect(daysToRipe(slot({ wateredDays: 1, wateredToday: true }))).toBe(10); // watered on its first day: the same morning
    expect(daysToRipe(slot({ wateredDays: 10, wateredToday: true }))).toBe(1);
    expect(daysToRipe(slot({ wateredDays: 10, ripe: true }))).toBe(0);
  });

  it("groups by crop and day, across empty slots", () => {
    const { events } = comingUp(fall(9), [slot({ crop: null }), slot({ wateredDays: 7 }), slot({ wateredDays: 7 }), slot({ wateredDays: 10, ripe: true })], []);
    expect(events.filter((e) => e.kind === "ripe").map((e) => [e.dayCount, e.text])).toEqual([
      [68, "Pumpkin ×1 ready to harvest"],
      [71, "Pumpkin ×2 ripe"],
    ]);
  });
});

describe("CAL-4, FARM-9: too late to ripen", () => {
  it("the last chance is a tenth watering on day 30; after that it says so instead of a day", () => {
    const inTime = comingUp(fall(21), [slot()], []);
    expect(inTime.tooLate).toEqual([]);
    expect(inTime.events.find((e) => e.kind === "ripe")!.dayCount).toBe(90); // Winter 1
    const late = comingUp(fall(22), [slot(), slot()], []);
    expect(late.tooLate).toEqual(["Pumpkin ×2 won't ripen before Winter, even watered every day."]);
    expect(late.events.some((e) => e.kind === "ripe")).toBe(false);
  });
});

describe("CAL-5, CAL-7: jobs and the season", () => {
  it("a job is on its last day, the season on day 30, and nothing about blessings", () => {
    const { events } = comingUp(fall(9), [], [job(), job({ daysLeft: 1 })]);
    expect(events.map((e) => [e.kind, e.dayCount])).toEqual([["job", 68], ["job", 70], ["season", 89]]);
    expect(events[1]!.text).toBe("Last day for Gill Netter's job: 10 Trout");
    expect(events[2]!.text).toBe("Last day of Fall. Tomorrow is Winter: new places open and stages start again.");
    expect(events.map((e) => e.text).join()).not.toMatch(/bless/i);
  });
});

describe("CAL-1, CAL-2, CAL-6: the page", () => {
  it("30 days with today marked, pictures on the days, and Coming up from every plot", async () => {
    server([slot({ wateredDays: 7 }), slot({ crop: null })], [job()]);
    render(<CalendarScreen date={fall(9)} onOffline={() => {}} />);
    expect(screen.getByRole("heading", { name: "Fall · Year 1" })).toBeInTheDocument();
    expect(screen.getAllByTestId(/^day-/)).toHaveLength(30);
    expect(screen.getByTestId("day-9")).toHaveAttribute("aria-current", "date");
    await waitFor(() => expect(screen.getByTestId("day-12")).toHaveAccessibleName("Fall 12, Pumpkin ×1 ripe"));
    expect(screen.getByTestId("day-11")).toHaveAccessibleName("Fall 11, Pumpkin ×1 ripe, Last day for Gill Netter's job: 10 Trout"); // Plot 2's crop
    expect([...screen.getByTestId("day-11").querySelectorAll("img")].map((i) => i.getAttribute("src"))).toEqual(["/icons/field-pumpkin-ripe.png", "/icons/menu-news-board.png"]);
    expect(screen.getByTestId("day-30").querySelector("img")).toHaveAttribute("src", "/icons/month-winturr.png");
    const next = within(screen.getByRole("region", { name: "Coming up" })).getAllByRole("listitem");
    expect(next.map((l) => l.querySelector("p")!.textContent)).toEqual(["Fall 11", "Fall 11", "Fall 12", "Fall 30"]);
    expect(screen.getByText("Ripe days count on watering every day, today too.")).toBeInTheDocument();
  });

  it("opens with what it last knew, then warns about crops that won't make it", async () => {
    server([slot({ wateredDays: 1 })], []);
    const first = render(<CalendarScreen date={fall(29)} onOffline={() => {}} />);
    expect(await screen.findByTestId("too-late")).toHaveTextContent("Pumpkin ×1 won't ripen before Winter"); // Plot 2's makes it, on Winter 1
    expect(within(screen.getByRole("region", { name: "Coming up" })).getAllByRole("listitem")[0]).toHaveTextContent("Tomorrow");
    first.unmount();
    render(<CalendarScreen date={fall(29)} onOffline={() => {}} />);
    expect(screen.getByTestId("too-late")).toBeInTheDocument(); // at once, before any answer
  });

  it("a failed read goes offline", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 500 })));
    const off = vi.fn();
    render(<CalendarScreen date={fall(1)} onOffline={off} />);
    await waitFor(() => expect(off).toHaveBeenCalled());
  });

  it("the launcher's Calendar tile opens it with its banner", async () => {
    fakePlayerServer();
    const player = globalThis.fetch;
    vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => (url === "/api/v1/me/plots" ? Response.json({ plots: [{ plot: 1 }] }) : url === "/api/v1/me/jobs" ? Response.json({ jobs: [], hearts: [] }) : player(url, init))));
    render(<App />);
    await screen.findByRole("heading", { name: "Welcome" });
    await openPlace("Calendar");
    expect(screen.getByRole("heading", { name: "Calendar" })).toBeInTheDocument();
    expect(screen.getByTestId("location-banner").querySelector("img")).toHaveAttribute("src", "/farm/calendar-banner.webp");
  });
});
