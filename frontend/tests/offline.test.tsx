import { readFileSync } from "node:fs";
import { join } from "node:path";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiFetch, OfflineModeError } from "../src/api";
import App from "../src/App";
import { OFFLINE_PICTURES, SOLITAIRE_PICTURES, itemIcon } from "../src/icons";
import { OFFLINE_PLACES, lastFarmer, rememberFarmer } from "../src/offline";
import { PICTURE_CACHE, SHELL_CACHE, keepForOffline } from "../src/pwa/offlineFiles";
import { restart } from "../src/pwa/restart";
import { type Game, saveGame } from "../src/solitaire";
import { CACHE_NAME, ICON_CACHE } from "../src/sw/logic";
import { isOn, setOn } from "../src/switches";
import { makeCaches } from "./helpers/fakeCaches";
import { openPlace } from "./helpers/nav";

// Covers docs/ux/offline.md (OFF).

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));
vi.mock("../src/pwa/restart", () => ({ restart: vi.fn() }));

const WREN = { userName: "Wren", iconId: "fox" };
let signal: boolean;
let signedIn: boolean;
let calls: string[];
beforeEach(() => {
  window.localStorage.clear();
  signal = true;
  signedIn = true;
  calls = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const at = `${init?.method ?? "GET"} ${url.replace("/api/v1", "")}`;
      calls.push(at);
      if (!signal) throw new TypeError("Failed to fetch");
      if (at === "GET /me") return signedIn ? Response.json({ signedIn: true }) : new Response("", { status: 401 });
      if (at === "GET /me/character") return Response.json({ character: { ...WREN, stats: { energy: { current: 80, max: 100 }, health: { current: 10, max: 10 } } } });
      if (at === "GET /me/farm") return Response.json({ farm: { name: "Wren Farm", iconId: "cottage" } });
      if (at === "GET /health") return Response.json({ ok: true, db: true });
      return new Response("", { status: 500 });
    }),
  );
});

const button = (name: string | RegExp) => screen.getByRole("button", { name });
const tiles = () => {
  const list = screen.queryByRole("region", { name: "These work without the internet" });
  return list ? within(list).getAllByRole("button").map((b) => b.textContent) : [];
};
const NAMES = ["Solitaire", "Dice", "Life Counter", "Shelf Help"];
const settle = () => act(() => new Promise((r) => setTimeout(r, 30)));
const online = () => screen.findByRole("heading", { name: "Todos" });

describe("OFF-1: no connection", () => {
  it("says so, with the four places that work; each opens with Back, and asks the server nothing", async () => {
    rememberFarmer(WREN);
    signal = false;
    render(<App />);
    await screen.findByRole("heading", { name: "Can't reach the farm" });
    expect(tiles()).toEqual(NAMES);
    expect(OFFLINE_PLACES).toHaveLength(4);
    await settle();
    calls = [];
    for (const [name, there] of [["Solitaire", "Deal"], ["Dice", "Roll a d20"], ["Life Counter", "Gain 1 life"], ["Shelf Help", /^How to play/]] as const) {
      await userEvent.click(button(name));
      expect(within(screen.getByRole("banner")).getByRole("heading", { name })).toBeInTheDocument();
      expect(button(there)).toBeInTheDocument();
      expect(screen.queryByTestId("footer")).not.toBeInTheDocument();
      await userEvent.click(within(screen.getByRole("banner")).getByRole("button", { name: "Back to the offline page" }));
    }
    await settle();
    expect(calls).toEqual([]);
  });

  it("a page opens from a page, and goes back the way it came; Paige knows the farmer", async () => {
    rememberFarmer(WREN);
    signal = false;
    render(<App />);
    await userEvent.click(await screen.findByRole("button", { name: "Shelf Help" }));
    expect(screen.getByTestId("person-card")).toHaveTextContent("Wren");
    await userEvent.click(button(/^How to play/));
    await userEvent.click(button(/^Settings and offline/));
    expect(screen.getByRole("region", { name: "Without the internet" })).toBeInTheDocument();
    await userEvent.click(within(screen.getByRole("banner")).getByRole("button", { name: "Back to How to play" }));
    await userEvent.click(within(screen.getByRole("banner")).getByRole("button", { name: "Back to Shelf Help" }));
    expect(screen.getByRole("list", { name: "Sections" })).toBeInTheDocument();
  });

  it("OFF-2: nothing about the farm is offered, and Try again brings it all back", async () => {
    rememberFarmer(WREN);
    signal = false;
    render(<App />);
    await screen.findByRole("heading", { name: "Can't reach the farm" });
    expect(screen.queryByRole("button", { name: "Open The Crossroads" })).not.toBeInTheDocument();
    signal = true;
    await userEvent.click(button("Try again"));
    expect(await online()).toBeInTheDocument();
    expect(button("Open The Crossroads")).toBeInTheDocument();
  });
});

describe("OFF-3, OFF-4: Offline mode", () => {
  it("off at first; on, it works at once, nothing is asked of the server, and it lasts through a restart", async () => {
    const first = render(<App />);
    await online();
    await openPlace("Settings");
    const toggle = screen.getByRole("switch", { name: "Offline mode" });
    expect(toggle).not.toBeChecked();
    expect(toggle).toHaveAccessibleDescription("Only what works without the internet. Your farm waits.");
    await userEvent.click(toggle);
    expect(await screen.findByRole("heading", { name: "Offline mode is on" })).toBeInTheDocument();
    expect(tiles()).toEqual(NAMES);
    first.unmount();
    calls = [];
    render(<App />);
    expect(screen.getByRole("heading", { name: "Offline mode is on" })).toBeInTheDocument();
    await userEvent.click(button("Dice"));
    await settle();
    expect(calls).toEqual([]);
    await expect(apiFetch("/me")).rejects.toBeInstanceOf(OfflineModeError);
    expect(calls).toEqual([]);
  });

  it("Go online turns it off and opens the farm", async () => {
    setOn("offline", true);
    rememberFarmer(WREN);
    render(<App />);
    expect(screen.queryByRole("button", { name: "Try again" })).not.toBeInTheDocument();
    await userEvent.click(button("Go online"));
    expect(await online()).toBeInTheDocument();
    expect(isOn("offline")).toBe(false);
  });

  it("Go online with no signal says it can't reach the farm", async () => {
    setOn("offline", true);
    rememberFarmer(WREN);
    signal = false;
    render(<App />);
    await userEvent.click(button("Go online"));
    expect(await screen.findByRole("heading", { name: "Can't reach the farm" })).toBeInTheDocument();
    expect(tiles()).toEqual(NAMES);
  });
});

describe("OFF-5: nobody is pulled out of a place that works", () => {
  it("losing the signal in Solitaire changes nothing there; the next page that needs it finds out", async () => {
    render(<App />);
    await online();
    await openPlace("Solitaire");
    signal = false;
    await userEvent.click(button("Deal"));
    expect(await screen.findByRole("list", { name: "Columns" }, { timeout: 10_000 })).toBeInTheDocument();
    await openPlace("Mail");
    expect(await screen.findByRole("heading", { name: "Can't reach the farm" })).toBeInTheDocument();
    // The signal coming back doesn't close what was opened here.
    await userEvent.click(button("Solitaire"));
    signal = true;
    await settle();
    expect(screen.getByRole("list", { name: "Columns" })).toBeInTheDocument();
  });
});

describe("OFF-6: whose it is", () => {
  it("the farmer who played last, with their unfinished game", async () => {
    const first = render(<App />);
    await online();
    await waitFor(() => expect(lastFarmer()).toEqual({ userName: "Wren" }));
    const game: Game = { id: "g", deck: Array.from({ length: 52 }, (_, i) => i), moves: ["draw"] };
    saveGame("Wren", game);
    first.unmount();
    signal = false;
    render(<App />);
    await userEvent.click(await screen.findByRole("button", { name: "Solitaire" }));
    expect(button("Deck, 23 left")).toBeInTheDocument();
  });

  it("nobody yet, or a damaged note: no places", async () => {
    signal = false;
    window.localStorage.setItem("last-farmer", '{"userName":4}');
    render(<App />);
    await screen.findByRole("heading", { name: "Can't reach the farm" });
    expect(tiles()).toEqual([]);
  });

  it("signed out forgets them, and so does Log out", async () => {
    rememberFarmer(WREN);
    signedIn = false;
    const first = render(<App />);
    await waitFor(() => expect(lastFarmer()).toBeNull());
    first.unmount();
    signedIn = true;
    render(<App />);
    await online();
    await openPlace("Settings");
    vi.mocked(fetch).mockResolvedValue(new Response(null, { status: 204 }));
    await userEvent.click(button("Log out"));
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Log out" }));
    await waitFor(() => expect(restart).toHaveBeenCalled());
    expect(lastFarmer()).toBeNull();
  });
});

describe("OFF-8: this version's files are kept", () => {
  const picture = () => new Response("x", { headers: { "Content-Type": "image/png" } });
  const html = () => new Response("page", { headers: { "Content-Type": "text/html; charset=utf-8" } });

  it("the page, its files and every picture the places show, once, past the last version's worker", async () => {
    const caches = makeCaches();
    const get = vi.fn(async (url: string) => (url === "/" ? html() : picture()));
    const deps = { caches, fetch: get, files: () => ["/assets/main-1.js"] };
    await keepForOffline(deps);
    expect([...caches.stores.get(SHELL_CACHE)!.entries.keys()]).toEqual(["/", "/assets/main-1.js"]);
    expect([...caches.stores.get(PICTURE_CACHE)!.entries.keys()].sort()).toEqual([...new Set(OFFLINE_PICTURES)].sort());
    expect(get).toHaveBeenCalledWith(`${SOLITAIRE_PICTURES.cat}?${PICTURE_CACHE}`);
    expect(OFFLINE_PICTURES).toContain(itemIcon("trout"));
    const asked = get.mock.calls.length;
    await keepForOffline(deps);
    expect(get).toHaveBeenCalledTimes(asked);
  });

  it("a missing file answered with the page, an error or no signal isn't kept; no caches is no trouble", async () => {
    const caches = makeCaches();
    let n = 0;
    await keepForOffline({ caches, files: () => [], fetch: async () => { if (n++ % 3 === 0) throw new Error("no signal"); return n % 3 === 1 ? new Response("", { status: 500 }) : html(); } });
    expect([...caches.stores.get(PICTURE_CACHE)!.entries.keys()]).toEqual([]);
    await keepForOffline({ caches: undefined, files: () => [], fetch: async () => picture() });
    await keepForOffline({ caches: { open: async () => { throw new Error("no room"); } }, files: () => [], fetch: async () => picture() });
  });

  it("goes where the service worker looks", () => {
    expect([SHELL_CACHE, PICTURE_CACHE]).toEqual([CACHE_NAME, ICON_CACHE]);
    // sw.js must import nothing, so the page can't share the worker's file.
    expect(readFileSync(join(__dirname, "../src/pwa/offlineFiles.ts"), "utf8")).not.toMatch(/from "\.\.\/sw/);
  });
});
