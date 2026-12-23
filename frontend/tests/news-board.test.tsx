import { balance } from "@shared/balance";
import { TOWNSPEOPLE } from "@shared/townspeople";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import App from "../src/App";
import Hearts, { heartsText } from "../src/components/Hearts";
import { NewsBoardScreen } from "../src/components/NewsBoardScreen";
import RelationshipsScreen from "../src/components/RelationshipsScreen";
import { BOOKS } from "../src/library";
import { TOWN_LIST } from "../src/townspeople";
import { UPDATES, updateTitle } from "../src/updates";
import { openPlace, openTab } from "./helpers/nav";

// Covers docs/design/news-board.md (browser side).

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));

const job = (id: string, person: string, itemId: string, pay: number, daysLeft: number) => ({ id, person, itemId, quantity: 10, pay, daysLeft });
const JOBS = [job("a", "lola", "oak-wood", 22, 1), job("b", "gill", "trout", 55, 7), job("c", "gill", "stone", 22, 6)];

function server({ jobs = JOBS, trout = 13, hearts = {} as Record<string, number>, answer = "done" as "done" | "gone" | "down", jobsDown = false } = {}) {
  const s = { jobs, items: [{ itemId: "gold", quantity: 5 }, { itemId: "trout", quantity: trout }, { itemId: "oak-wood", quantity: 4 }], posts: [] as unknown[], hold: null as Promise<void> | null };
  const view = () => ({ jobs: s.jobs, hearts: TOWNSPEOPLE.map((person) => ({ person, hearts: hearts[person] ?? 0 })) });
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    const at = url.replace("/api/v1", "").replace(/\?.*/, "");
    if (at === "/me") return Response.json({ signedIn: true });
    if (at === "/me/character") return Response.json({ character: { userName: "Wren", iconId: "fox", date: { dayCount: 0, year: 1, month: "sprong", day: 1 }, stats: { energy: { current: 100, max: 100 }, health: { current: 10, max: 10 } } } });
    if (at === "/me/farm") return Response.json({ farm: { name: "Wren Farm", iconId: "cottage" } });
    if (at === "/health") return Response.json({ ok: true, db: true });
    if (at === "/blessing") return Response.json({ month: 12, blessing: { name: "Blessing of December", text: "More milk." } });
    if (at === "/me/inventory") return Response.json({ items: s.items });
    if (s.hold && at === "/me/jobs") await s.hold;
    if (at === "/me/jobs") return jobsDown ? new Response("", { status: 500 }) : Response.json(view());
    if (at === "/me/jobs/deliveries") {
      const { jobId } = JSON.parse(String(init!.body)) as { jobId: string };
      s.posts.push(jobId);
      const done = s.jobs.find((j) => j.id === jobId)!;
      if (answer === "down") return new Response("", { status: 500 });
      s.jobs = s.jobs.filter((j) => j !== done);
      if (answer === "gone") return Response.json({ error: { code: "not_found", message: "x" } }, { status: 404 });
      hearts[done.person] = Math.min(10, (hearts[done.person] ?? 0) + 0.25);
      s.items = [{ itemId: "gold", quantity: 5 + done.pay }, { itemId: "trout", quantity: 3 }];
      return Response.json({ ...view(), goldEarned: done.pay, items: s.items });
    }
    throw new Error(`unexpected ${url}`);
  }));
  return s;
}
const rows = async () => within(await screen.findByRole("list", { name: "Jobs" })).getAllByRole("listitem");

describe("NEWS-1: the board", () => {
  it("the blessing on top, then Jobs and Updates, opening on Jobs, in the app", async () => {
    server();
    render(<App />);
    await screen.findByRole("heading", { name: "Todos" });
    await openPlace("News Board, Jobs & updates");
    const blessing = await screen.findByRole("heading", { name: "Blessing of December" });
    const tabs = screen.getAllByRole("tab");
    expect(tabs.map((t) => t.textContent)).toEqual(["Jobs", "Updates"]);
    expect(tabs[0]).toHaveAttribute("aria-selected", "true");
    expect(blessing.compareDocumentPosition(tabs[0]!)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    await openTab("Updates");
    expect(blessing).toBeVisible();
    // An update's book opens in the library.
    await userEvent.click(screen.getByRole("button", { name: /Jobs and hearts/ }));
    expect(within(screen.getByRole("banner")).getByRole("heading", { name: "Jobs and hearts" })).toBeInTheDocument();
    expect(within(screen.getByRole("banner")).getByRole("button", { name: "Back to Shelf Help" })).toBeInTheDocument();
  });

  it("SHELL-10: opens with the jobs already read, its buttons waiting for the fresh answer", async () => {
    const s = server();
    render(<App />);
    await screen.findByRole("heading", { name: "Todos" });
    await waitFor(() => expect(vi.mocked(fetch).mock.calls.map(([u]) => u)).toContain("/api/v1/me/jobs"));
    await new Promise((r) => setTimeout(r, 20));
    let release = () => {};
    s.hold = new Promise((r) => (release = r));
    await openPlace("News Board, Jobs & updates");
    expect(screen.getByRole("heading", { name: "Blessing of December" })).toBeInTheDocument();
    const button = screen.getByRole("button", { name: "Give Gill Netter 10 Trout" });
    expect(button).toBeDisabled();
    release();
    await waitFor(() => expect(button).toBeEnabled());
  });
});

describe("NEWS-2, NEWS-4, NEWS-5: the Jobs tab", () => {
  it("who, what, the pay, the days left, and how many you have", async () => {
    server();
    render(<NewsBoardScreen onOffline={() => {}} />);
    const [lola, gill, stone] = await rows();
    expect(lola).toHaveTextContent("Lola StakesNeeds 10 Oak WoodLast day22 Peachies¼ heart");
    expect(lola!.querySelector("img")!.getAttribute("src")).toBe("/icons/person-lola.png");
    expect(within(lola!).getByRole("button", { name: "You have 4 of 10 Oak Wood" })).toBeDisabled();
    expect(gill).toHaveTextContent("Gill NetterNeeds 10 Trout7 days left55 Peachies¼ heart");
    expect(within(gill!).getByRole("button", { name: "Give Gill Netter 10 Trout" })).toBeEnabled();
    expect(within(stone!).getByRole("button", { name: "You have 0 of 10 Stone" })).toBeDisabled();
  });

  it("finishing one: Peachies and a quarter heart in toasts, the Bag follows, the job goes", async () => {
    const s = server();
    const onToast = vi.fn();
    const onItems = vi.fn();
    render(<NewsBoardScreen onOffline={() => {}} onToast={onToast} onItems={onItems} />);
    await userEvent.click(await screen.findByRole("button", { name: "Give Gill Netter 10 Trout" }));
    await waitFor(() => expect(onToast.mock.calls.map(([t]) => t)).toEqual([
      { icon: "/icons/item-gold.png", text: "+55 Peachies" },
      { icon: "/icons/game-heart-full.png", text: "+¼ heart with Gill Netter" },
    ]));
    expect(onItems).toHaveBeenLastCalledWith(s.items);
    expect(s.posts).toEqual(["b"]);
    expect(await rows()).toHaveLength(2);
  });

  it("NEWS-6: with full hearts there's Peachies but no heart, promised or given; none left says when more come", async () => {
    server({ jobs: [JOBS[1]!], hearts: { gill: 10 } });
    const onToast = vi.fn();
    render(<NewsBoardScreen onOffline={() => {}} onToast={onToast} />);
    expect((await rows())[0]).not.toHaveTextContent("heart");
    await userEvent.click(await screen.findByRole("button", { name: "Give Gill Netter 10 Trout" }));
    expect(await screen.findByText("No jobs left today. New ones go up after you sleep.")).toBeInTheDocument();
    expect(onToast).toHaveBeenCalledTimes(1);
  });

  it("a job that's gone refreshes the board; no connection goes offline", async () => {
    server({ answer: "gone" });
    const { unmount } = render(<NewsBoardScreen onOffline={() => {}} />);
    await userEvent.click(await screen.findByRole("button", { name: "Give Gill Netter 10 Trout" }));
    await waitFor(async () => expect(await rows()).toHaveLength(2));
    unmount();
    server({ answer: "down" });
    const onOffline = vi.fn();
    render(<NewsBoardScreen onOffline={onOffline} />);
    await waitFor(() => expect(screen.getByRole("button", { name: "Give Gill Netter 10 Trout" })).toBeEnabled());
    await userEvent.click(screen.getByRole("button", { name: "Give Gill Netter 10 Trout" }));
    await waitFor(() => expect(onOffline).toHaveBeenCalled());
  });
});

describe("NEWS-7: Relationships", () => {
  it("a tile under You; everyone in the town's order, with their place and hearts", async () => {
    server({ hearts: { gill: 3, paige: 10 } });
    render(<App />);
    await screen.findByRole("heading", { name: "Todos" });
    await openPlace("Relationships");
    const people = within(await screen.findByRole("list", { name: "Townspeople" })).getAllByRole("listitem");
    expect(people).toHaveLength(10);
    expect(TOWN_LIST.map((p) => p.id)).toEqual([...TOWNSPEOPLE]);
    expect(people[0]).toHaveTextContent("Gill NetterOff the Hook");
    const hearts = within(people[0]!).getByRole("img", { name: "3 of 10 hearts" });
    const pictures = [...hearts.querySelectorAll("img")].map((i) => i.getAttribute("src"));
    expect(pictures.filter((p) => p === "/icons/game-heart-full.png")).toHaveLength(3);
    expect(pictures.filter((p) => p === "/icons/game-heart-empty.png")).toHaveLength(balance.jobs.maxHearts - 3);
    expect(within(people[9]!).getByRole("img", { name: "10 of 10 hearts" })).toBeInTheDocument();
  });

  it("NEWS-6: quarters fill a heart from the left, and are read as fractions", () => {
    expect([0, 0.25, 0.5, 2.75, 10].map(heartsText)).toEqual(["0", "¼", "½", "2¾", "10"]);
    render(<Hearts count={2.75} />);
    const row = screen.getByRole("img", { name: "2¾ of 10 hearts" });
    const part = row.querySelector<HTMLImageElement>("[data-fill]")!;
    expect([part.dataset.fill, part.style.clipPath]).toEqual(["0.75", "inset(0px 28.125% 0px 0px)"]);
    expect(row.querySelectorAll("[data-fill]")).toHaveLength(1);
    expect([...row.querySelectorAll("img:not([data-fill])")].filter((i) => i.getAttribute("src")!.includes("full"))).toHaveLength(2);
  });

  it("can't load: the offline screen", async () => {
    server({ jobsDown: true });
    const onOffline = vi.fn();
    render(<RelationshipsScreen onOffline={onOffline} />);
    expect(screen.getByRole("status")).toHaveTextContent("Counting hearts…");
    await waitFor(() => expect(onOffline).toHaveBeenCalled());
  });
});

describe("NEWS-8: Updates", () => {
  it("each version by its UTC date, newest first, one a day, with bullets", async () => {
    expect(updateTitle("2026-12-22")).toBe("December 22, 2026");
    const dates = UPDATES.map((u) => u.date);
    expect(dates).toEqual([...new Set(dates)].sort().reverse());
    const onBook = vi.fn();
    server();
    render(<NewsBoardScreen onOffline={() => {}} onBook={onBook} />);
    await openTab("Updates");
    const list = screen.getByRole("list", { name: "Updates" });
    expect(within(list).getAllByRole("heading").map((h) => h.textContent)).toEqual(dates.map(updateTitle));
    for (const line of UPDATES[0]!.lines) expect(list).toHaveTextContent(line.text);
    await userEvent.click(within(list).getAllByRole("button")[0]!);
    const first = BOOKS.find((b) => b.id === UPDATES.flatMap((u) => u.lines).find((l) => l.book)!.book)!;
    expect(onBook).toHaveBeenCalledWith({ id: first.id, title: first.title });
  });

  it("every book an update points to is on the shelf", () => {
    const shelf = new Set(BOOKS.map((b) => b.id));
    for (const { book } of UPDATES.flatMap((u) => u.lines)) if (book) expect(shelf).toContain(book);
  });
});

describe("LIB-2, LIB-3: the Jobs and hearts book", () => {
  it("comes after the town goal, with the real numbers", () => {
    const ids = BOOKS.map((b) => b.id);
    expect(ids[ids.indexOf("jobs") - 1]).toBe("community");
    expect(BOOKS.find((b) => b.id === "jobs")!.sections.flatMap((s) => s.lines).join(" ")).toContain("pays 10% more than a shop does: 22 Peachies for wood, 55 Peachies for Trout and 22 Peachies for Stone");
  });
});
