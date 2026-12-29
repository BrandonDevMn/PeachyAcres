import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ITEMS } from "@shared/items";
import App from "../src/App";
import { getSession, sessionIsAdmin } from "../src/api";
import { AdminLogScreen, AdminPlayerScreen, AdminScreen, dateTime } from "../src/components/AdminScreens";
import { openPlace } from "./helpers/nav";

// Covers docs/design/admin.md (browser side). The server checks every call.

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));
afterEach(() => vi.unstubAllGlobals());

const PAL = {
  id: "farm-pal",
  userName: "Gumdrop7",
  iconId: "frog",
  farmName: "Gum Farm",
  farmIconId: "cottage",
  joinedAt: Date.UTC(2026, 11, 1),
  lastPlayedAt: Date.UTC(2026, 11, 18),
  stats: { dayCount: 4, energy: 80, health: 9, plots: 2, barns: 1 },
};
const BARE = { ...PAL, id: "farm-bare", userName: null, iconId: null, farmName: null, farmIconId: null, lastPlayedAt: null, stats: null };

function server({ admin = true, items = [{ itemId: "trout", quantity: 3 }] as { itemId: string; quantity: number }[], fail = false } = {}) {
  let bag = items;
  const calls: { url: string; body?: unknown }[] = [];
  const fetch = vi.fn(async (url: string, init?: RequestInit) => {
    calls.push({ url, body: init?.body ? JSON.parse(String(init.body)) : undefined });
    if (fail && url.startsWith("/api/v1/admin")) return Response.json({ error: { code: "forbidden", message: "Admins only" } }, { status: 403 });
    if (url === "/api/v1/me") return Response.json(admin ? { signedIn: true, admin: true } : { signedIn: true });
    if (url === "/api/v1/me/character") return Response.json({ character: { userName: "brandon04", iconId: "fox" } });
    if (url === "/api/v1/me/farm") return Response.json({ farm: { name: "Bramble Farm", iconId: "cottage" } });
    if (url === "/api/v1/health") return Response.json({ ok: true, db: true });
    if (url === "/api/v1/me/inventory") return Response.json({ items: [] });
    if (url.startsWith("/api/v1/admin/players?q=")) return Response.json({ players: url.includes("zzz") ? [] : [PAL] });
    if (url === "/api/v1/admin/players") return Response.json({ players: [PAL, BARE] });
    if (url === "/api/v1/admin/players/farm-pal/items") {
      const { itemId, change } = JSON.parse(String(init!.body)) as { itemId: string; change: number };
      const has = bag.find((i) => i.itemId === itemId)?.quantity ?? 0;
      bag = [...bag.filter((i) => i.itemId !== itemId), ...(has + change > 0 ? [{ itemId, quantity: has + change }] : [])];
      return Response.json({ player: PAL, items: bag });
    }
    if (url === "/api/v1/admin/players/farm-pal") return Response.json({ player: PAL, items: bag });
    if (url === "/api/v1/admin/log")
      return Response.json({ entries: [{ id: "l1", adminName: "brandon04", playerName: "Gumdrop7", itemId: "gold", change: 500, at: Date.UTC(2026, 11, 19, 15) }, { id: "l2", adminName: "brandon04", playerName: "Gumdrop7", itemId: "trout", change: -2, at: Date.UTC(2026, 11, 19, 14) }] });
    throw new Error(`unexpected ${url}`);
  });
  vi.stubGlobal("fetch", fetch);
  return calls;
}

async function toYouPage() {
  render(<App />);
  await screen.findByRole("heading", { name: "Todos" });
  await openPlace("Profile");
}

describe("ADMIN-2: who sees it", () => {
  it("admins see Admin last in the launcher's Miscellaneous section", async () => {
    server();
    await toYouPage();
    await userEvent.click(screen.getByRole("button", { name: "Open The Crossroads" }));
    const rows = within(screen.getByRole("region", { name: "Miscellaneous" })).getAllByRole("button");
    expect(rows.at(-1)).toHaveAccessibleName("Admin");
    expect(rows.at(-1)!.querySelector("img")?.getAttribute("src")).toBe("/icons/menu-admin.png");
    await userEvent.click(rows.at(-1)!);
    expect(within(screen.getByRole("banner")).getByRole("heading", { name: "Admin" })).toBeInTheDocument();
    expect(await screen.findByRole("list", { name: "Players" })).toBeInTheDocument();
  });

  it("nobody else does", async () => {
    server({ admin: false });
    await toYouPage();
    await userEvent.click(screen.getByRole("button", { name: "Open The Crossroads" }));
    expect(within(screen.getByRole("dialog", { name: "The Crossroads" })).queryByRole("button", { name: /Admin/ })).not.toBeInTheDocument();
  });

  it("the session check reads the flag", async () => {
    server({ admin: true });
    await getSession();
    expect(sessionIsAdmin()).toBe(true);
    server({ admin: false });
    await getSession();
    expect(sessionIsAdmin()).toBe(false);
  });
});

describe("ADMIN-3: the players", () => {
  it("names, farms, day and last played; search; open one", async () => {
    const calls = server();
    const onOpen = vi.fn();
    render(<AdminScreen onOpen={onOpen} onLog={() => {}} />);
    const list = await screen.findByRole("list", { name: "Players" });
    expect(within(list).getAllByRole("button").map((b) => b.textContent)).toEqual([
      `Gumdrop7Gum Farm · Day 5 · last played ${dateTime(Date.UTC(2026, 11, 18))}›`, // docs/design/admin.md: date and time
      "(no character yet)No farm · last played never›",
    ]);
    await userEvent.type(screen.getByLabelText("Search players"), "gum");
    await waitFor(() => expect(calls.some((c) => c.url === "/api/v1/admin/players?q=gum")).toBe(true));
    await userEvent.click(within(await screen.findByRole("list", { name: "Players" })).getAllByRole("button")[0]!);
    expect(onOpen).toHaveBeenCalledWith(PAL);
    await userEvent.clear(screen.getByLabelText("Search players"));
    await userEvent.type(screen.getByLabelText("Search players"), "zzz");
    expect(await screen.findByText("No players match.")).toBeInTheDocument();
  });

  it("a refused call says admins only", async () => {
    server({ fail: true });
    render(<AdminScreen onOpen={() => {}} onLog={() => {}} />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't load that. Admins only.");
  });
});

const addNew = async (name: string) => {
  await userEvent.click(screen.getByRole("button", { name: "Add an item" }));
  await userEvent.click(within(screen.getByRole("dialog", { name: "Add which item?" })).getByRole("button", { name }));
};
const howMany = async (n: string) => {
  await userEvent.clear(screen.getByLabelText("How many"));
  await userEvent.type(screen.getByLabelText("How many"), n);
};

describe("ADMIN-4: one player's Bag", () => {
  it("their stats and items; Add needs no confirm", async () => {
    const calls = server();
    render(<AdminPlayerScreen id="farm-pal" />);
    expect(await screen.findByTestId("admin-stats")).toHaveTextContent("Day 5 · energy 80 · health 9 · 2 plots · 1 barns");
    expect(screen.getByText(`Joined ${dateTime(Date.UTC(2026, 11, 1))} · last played ${dateTime(Date.UTC(2026, 11, 18))}`)).toBeInTheDocument();
    expect(within(screen.getByRole("list", { name: "Their items" })).getByRole("button", { name: "Trout, 3, Common" })).toBeInTheDocument();
    await addNew("Peachies");
    await howMany("500");
    await userEvent.click(screen.getByRole("button", { name: "Add 500" }));
    expect(await screen.findByText("Added 500 Peachies.")).toBeInTheDocument();
    expect(calls.at(-1)).toEqual({ url: "/api/v1/admin/players/farm-pal/items", body: { itemId: "gold", change: 500 } });
    // More of what they have, from its card.
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await userEvent.click(await screen.findByRole("button", { name: "Peachies, 500" }));
    await userEvent.click(within(screen.getByTestId("item-card")).getByRole("button", { name: "Add" }));
    expect(await screen.findByText("Added 1 Peachy.")).toBeInTheDocument();
  });

  it("Remove asks first; Cancel removes nothing", async () => {
    const calls = server();
    render(<AdminPlayerScreen id="farm-pal" />);
    await userEvent.click(await screen.findByRole("button", { name: "Trout, 3, Common" }));
    await howMany("2");
    await userEvent.click(within(screen.getByTestId("item-card")).getByRole("button", { name: "Remove" }));
    const sheet = screen.getByRole("dialog", { name: "Remove items?" });
    expect(sheet).toHaveTextContent("Remove 2 Trout from Gumdrop7?");
    await userEvent.click(within(sheet).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(calls.filter((c) => c.body)).toEqual([]);
    await userEvent.click(screen.getByRole("button", { name: "Trout, 3, Common" }));
    await howMany("2");
    await userEvent.click(within(screen.getByTestId("item-card")).getByRole("button", { name: "Remove" }));
    await userEvent.click(within(screen.getByRole("dialog", { name: "Remove items?" })).getByRole("button", { name: "Remove" }));
    expect(await screen.findByText("Removed 2 Trout.")).toBeInTheDocument();
    expect(calls.at(-1)?.body).toEqual({ itemId: "trout", change: -2 });
  });

  it("medals by colour and tier; a bad amount turns the buttons off", async () => {
    const calls = server({ items: [] });
    render(<AdminPlayerScreen id="farm-pal" />);
    expect(await screen.findByText("Empty.")).toBeInTheDocument();
    await addNew("Silver Community Medal · Tier 1");
    await userEvent.clear(screen.getByLabelText("Tier"));
    await userEvent.type(screen.getByLabelText("Tier"), "3");
    await howMany("10000");
    expect(screen.getByRole("button", { name: "Add" })).toBeDisabled();
    expect(screen.getByText("1 to 9,999")).toBeInTheDocument();
    await howMany("1");
    await userEvent.click(screen.getByRole("button", { name: "Add 1" }));
    await waitFor(() => expect(calls.at(-1)?.body).toEqual({ itemId: "silver-medal-3", change: 1 }));
  });

  it("INV-1, INV-5: an item is found among every one there is", async () => {
    server();
    render(<AdminPlayerScreen id="farm-pal" />);
    await userEvent.click(await screen.findByRole("button", { name: "Add an item" }));
    const every = within(screen.getByRole("dialog", { name: "Add which item?" }));
    expect(within(every.getByRole("list", { name: "Every item" })).getAllByRole("button")).toHaveLength(ITEMS.length + 3);
    await userEvent.type(every.getByLabelText("Search items"), "necron ing");
    expect(within(every.getByRole("list", { name: "Every item" })).getAllByRole("button").map((b) => b.getAttribute("aria-label"))).toEqual(["Necronium Ingot"]);
    await userEvent.click(every.getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("a failed change says so; a refused load says admins only", async () => {
    server();
    const first = render(<AdminPlayerScreen id="farm-pal" />);
    await userEvent.click(await first.findByRole("button", { name: "Trout, 3, Common" }));
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 500 })));
    await userEvent.click(first.getByRole("button", { name: "Add" }));
    expect(await first.findByText("That didn't work. Try again.")).toBeInTheDocument();
    first.unmount();
    server({ fail: true });
    render(<AdminPlayerScreen id="farm-pal" />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Admins only");
  });
});

describe("ADMIN-5: recent changes", () => {
  it("who changed what for whom, newest first", async () => {
    server();
    render(<AdminLogScreen />);
    const list = await screen.findByRole("list", { name: "Recent changes" });
    const rows = within(list).getAllByRole("listitem").map((li) => li.textContent);
    expect(rows[0]).toContain("brandon04 added 500 Peachies to Gumdrop7");
    expect(rows[1]).toContain("brandon04 removed 2 Trout from Gumdrop7");
  });

  it("empty, and refused", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ entries: [] })));
    const a = render(<AdminLogScreen />);
    expect(await a.findByText("No changes yet.")).toBeInTheDocument();
    a.unmount();
    server({ fail: true });
    render(<AdminLogScreen />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Admins only");
  });

  it("the panel links to it", async () => {
    server();
    const onLog = vi.fn();
    render(<AdminScreen onOpen={() => {}} onLog={onLog} />);
    await userEvent.click(screen.getByRole("button", { name: /Recent changes/ }));
    expect(onLog).toHaveBeenCalled();
  });
});
