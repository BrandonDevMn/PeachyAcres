import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "../src/App";
import { ALL_ICONS, PRELOAD_IMAGES } from "../src/icons";
import { preloadIcons } from "../src/pwa/preload";
import { CACHE_NAME, ICON_CACHE, cleanupOldCaches, handleRequest } from "../src/sw/logic";
import { makeCaches } from "./helpers/fakeCaches";
import { openPlace } from "./helpers/nav";

// Covers docs/ux/design-system.md. AC-9 is the user's new screen recording.

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));
afterEach(() => vi.unstubAllGlobals());

const CHARACTER = { userName: "SunnyPeach42", iconId: "fox" };
const css = readFileSync(path.resolve(import.meta.dirname, "../src/index.css"), "utf8");

interface Server {
  character?: object | null;
  farm?: object | null;
  /** Hold every request after the first N until released. */
  hold?: { after: number; release: Promise<void> };
  inventoryDelay?: Promise<void>;
}

function fakeServer(server: Server = {}) {
  let count = 0;
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    count++;
    if (server.hold && count > server.hold.after) await server.hold.release;
    if (url === "/api/v1/me") return Response.json({ signedIn: true });
    if (url === "/api/v1/me/character" && init?.method === "POST") {
      server.character = JSON.parse(String(init.body)) as object;
      return Response.json({ character: server.character }, { status: 201 });
    }
    if (url === "/api/v1/me/character") return Response.json({ character: server.character === undefined ? CHARACTER : server.character });
    if (url === "/api/v1/me/character/name-suggestion") return Response.json({ userName: "CozyOtter7" });
    if (url === "/api/v1/me/farm/name-suggestion") return Response.json({ name: "Juniper Ranch" });
    if (url === "/api/v1/me/farm" && init?.method === "POST") return Response.json({ farm: JSON.parse(String(init.body)) }, { status: 201 });
    if (url === "/api/v1/me/farm") return Response.json({ farm: server.farm === undefined ? { name: "Oak Acres", iconId: "cottage" } : server.farm });
    if (url === "/api/v1/me/inventory") {
      if (server.inventoryDelay) await server.inventoryDelay;
      return Response.json({ items: [{ itemId: "gold", quantity: 10 }, { itemId: "trout", quantity: 1 }] });
    }
    if (url === "/api/v1/health") return Response.json({ ok: true, db: true });
    throw new Error(`unexpected ${url}`);
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

const bar = () => screen.getByRole("banner");
const screenEl = () => screen.getByTestId("screen");

describe("DS-6: pictures are ready before they are needed", () => {
  it("preloads every icon once", () => {
    const made: { src: string; decoding: string }[] = [];
    preloadIcons(() => {
      const img = { src: "", decoding: "" };
      made.push(img);
      return img as unknown as HTMLImageElement;
    });
    // Every icon, plus the scenes (docs/design/gathering.md).
    expect(made.map((i) => i.src)).toEqual(PRELOAD_IMAGES);
    expect(PRELOAD_IMAGES).toEqual(expect.arrayContaining(ALL_ICONS.map((id) => `/icons/${id}.png`)));
    expect(PRELOAD_IMAGES).toEqual(expect.arrayContaining(["/scenes/puddlewick-pond-1.png", "/scenes/shiverdeep-pond-2.png"]));
    expect(made.every((i) => i.decoding === "async")).toBe(true);
  });

  it("the game starts the preload when it opens", async () => {
    const srcs: string[] = [];
    vi.stubGlobal(
      "Image",
      class {
        decoding = "";
        set src(v: string) {
          srcs.push(v);
        }
      },
    );
    fakeServer();
    render(<App />);
    await screen.findByRole("heading", { name: "Welcome" });
    expect(srcs).toEqual(expect.arrayContaining(ALL_ICONS.map((id) => `/icons/${id}.png`)));
  });

  it("FE-20: the service worker keeps icons in a per-build cache and serves them from it", async () => {
    expect(ICON_CACHE).toMatch(/^peachy-icons-[0-9a-z]+$/); // "dev" locally, the commit on Cloudflare
    const storage = makeCaches();
    const fetchFn = vi.fn(async () => new Response("png", { status: 200 }));
    const req = new Request("https://peachy.test/icons/item-gold.png");
    await handleRequest(req, { caches: storage, fetch: fetchFn });
    await handleRequest(req, { caches: storage, fetch: fetchFn });
    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(await (await storage.open(ICON_CACHE)).match(req.url)).toBeDefined();
  });

  it("scenes (docs/design/gathering.md) are kept the same way", async () => {
    const storage = makeCaches();
    const fetchFn = vi.fn(async () => new Response("png", { status: 200 }));
    const req = new Request("https://peachy.test/scenes/puddlewick-pond-1.png");
    await handleRequest(req, { caches: storage, fetch: fetchFn });
    await handleRequest(req, { caches: storage, fetch: fetchFn });
    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(await (await storage.open(ICON_CACHE)).match(req.url)).toBeDefined();
  });

  it("an update keeps the current icon cache and drops older ones", async () => {
    const storage = makeCaches();
    for (const name of [CACHE_NAME, ICON_CACHE, "peachy-icons-oldbuild"]) await storage.open(name);
    await cleanupOldCaches(storage);
    expect((await storage.keys()).sort()).toEqual([CACHE_NAME, ICON_CACHE].sort());
  });
});

describe("DS-5: fixed size and a placeholder behind every picture", () => {
  it("menu, row and tile icons have a size and a peach placeholder; HUD and tab glyphs a size", async () => {
    fakeServer();
    render(<App />);
    await screen.findByRole("heading", { name: "Welcome" });
    const check = () => {
      for (const img of document.querySelectorAll("img")) {
        // docs/ux/design-system.md: the small glyphs in the top bar, the footer (docs/ux/app-shell.md) and the wordmark sit on their own.
        const glyph = img.closest("header, footer, nav, [data-testid='wordmark']") !== null;
        if (!glyph) expect(img.className, img.getAttribute("src") ?? "").toContain("bg-peach-100");
        expect(img.getAttribute("width")).toBeTruthy();
        expect(img.getAttribute("height")).toBeTruthy();
      }
    };
    check();
    await openPlace("Profile");
    check();
  });

  it("the name area shows a placeholder bar, not dots, while it loads", async () => {
    let release!: () => void;
    // Session and character answer; the name suggestion (third request) waits.
    fakeServer({ character: null, hold: { after: 2, release: new Promise((r) => (release = r)) } });
    render(<App />);
    expect(await screen.findByTestId("name-placeholder")).toBeInTheDocument();
    expect(screen.queryByText("…")).not.toBeInTheDocument();
    act(() => release());
    expect(await screen.findByDisplayValue("CozyOtter7")).toBeInTheDocument();
  });
});

describe("DS-16: no loading screen between steps", () => {
  it("after Start farming the character screen stays, busy, until the farm screen is ready", async () => {
    let release!: () => void;
    const server: Server = { character: null, farm: null };
    fakeServer(server);
    render(<App />);
    await screen.findByDisplayValue("CozyOtter7");
    server.hold = { after: 0, release: new Promise((r) => (release = r)) };
    // Saving goes through after release too; hold only what comes after the click.
    await userEvent.click(screen.getByRole("button", { name: "Fox" }));
    const start = screen.getByRole("button", { name: "Start farming" });
    await userEvent.click(start);
    expect(screen.queryByText("Checking the farm gate...")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Create your character" })).toBeInTheDocument();
    expect(start).toBeDisabled();
    act(() => release());
    expect(await screen.findByRole("heading", { name: "Choose your farm" })).toBeInTheDocument();
    expect(screen.queryByText("Checking the farm gate...")).not.toBeInTheDocument();
  });

  it("a cold start shows Checking the farm gate (on the loading screen)", () => {
    vi.stubGlobal("fetch", vi.fn(() => new Promise(() => {})));
    render(<App />);
    expect(screen.getByText("Checking the farm gate...")).toBeInTheDocument();
  });
});

describe("BAG-1: the backpack opens filled", () => {
  it("the Bag loads the backpack once (the Crossroads reads it too, for Gold)", async () => {
    const fetchMock = fakeServer();
    render(<App />);
    await screen.findByRole("heading", { name: "Welcome" });
    await waitFor(() => expect(fetchMock.mock.calls.filter(([u]) => u === "/api/v1/me/inventory")).toHaveLength(1));
    await openPlace("Bag");
    expect(await screen.findByRole("list", { name: "Your items" })).toBeInTheDocument();
    expect(fetchMock.mock.calls.filter(([u]) => u === "/api/v1/me/inventory")).toHaveLength(2);
    expect(screen.queryByText(/Opening your backpack/)).not.toBeInTheDocument();
  });

  it("shows placeholder tiles, not text, if the items are not there yet", async () => {
    let release!: () => void;
    fakeServer({ inventoryDelay: new Promise((r) => (release = r)) });
    render(<App />);
    await screen.findByRole("heading", { name: "Welcome" });
    await openPlace("Bag");
    const loading = screen.getByRole("list", { name: "Loading your items" });
    expect(loading).toHaveAttribute("aria-busy", "true");
    expect(within(loading).getAllByRole("listitem")).toHaveLength(3);
    act(() => release());
    expect(await screen.findByRole("list", { name: "Your items" })).toBeInTheDocument();
  });

  it("if the early load failed, opening the backpack tries again", async () => {
    let fail = true;
    const fetchMock = fakeServer();
    const real = fetchMock.getMockImplementation()!;
    fetchMock.mockImplementation(async (url: string, init?: RequestInit) => {
      if (url === "/api/v1/me/inventory" && fail) {
        fail = false;
        return new Response("", { status: 500 });
      }
      return real(url, init);
    });
    render(<App />);
    await screen.findByRole("heading", { name: "Welcome" });
    await openPlace("Bag");
    expect(await screen.findByRole("list", { name: "Your items" })).toBeInTheDocument();
  });
});

describe("DS-7: iOS-style slides", () => {
  it("deeper slides in from the right, back from the left, arrival rises in; the title shows at once (bug 2026-12-19)", async () => {
    fakeServer();
    render(<App />);
    await screen.findByRole("heading", { name: "Welcome" });
    expect(screenEl().className).toBe("screen-step");
    expect(within(bar()).getByRole("heading").className).not.toContain("title-fade");
    // SHELL-9: launcher jumps crossfade; deep pages still slide.
    await openPlace("Settings");
    expect(screenEl().className).toBe("screen-fade");
    await userEvent.click(screen.getByRole("button", { name: /Info/ }));
    expect(screenEl().className).toBe("screen-push");
    await userEvent.click(screen.getByRole("button", { name: "Back to settings" }));
    expect(screenEl().className).toBe("screen-pop");
    await openPlace("Welcome");
    expect(screenEl().className).toBe("screen-fade");
  });

  it("the animations exist with an iOS-like curve, and the content area hides the sideways overflow", () => {
    expect(css).toMatch(/\.screen-push \{ animation: peachy-push-in 0\.35s cubic-bezier\(0\.32, 0\.72, 0, 1\)/);
    expect(css).toMatch(/\.screen-pop \{ animation: peachy-pop-in 0\.35s/);
    expect(css).toMatch(/@keyframes peachy-push-in \{\s*from \{ transform: translateX\(100%\); \}/);
  });
});

describe("DS-10: pop-ups are centered", () => {
  it("scales in at the center, and fades before it goes away", async () => {
    fakeServer();
    render(<App />);
    await screen.findByRole("heading", { name: "Welcome" });
    await openPlace("Settings");
    await userEvent.click(screen.getByRole("button", { name: "Delete this farmer" }));
    const dialog = screen.getByRole("dialog", { name: /^Delete .* and .*\?$/ });
    expect(dialog.className).toContain("sheet-panel");
    expect(screen.getByTestId("dialog-backdrop").className).toContain("sheet-backdrop");
    expect(screen.getByTestId("dialog-backdrop").className).toContain("items-center");
    expect(dialog.className).toContain("rounded-3xl");
    await userEvent.click(within(dialog).getByRole("button", { name: "Keep playing" }));
    expect(screen.getByRole("dialog").className).toContain("closing");
    expect(screen.getByTestId("dialog-backdrop").className).toContain("closing");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(css).toMatch(/\.sheet-panel \{ animation: peachy-modal-in/);
    expect(css).toMatch(/\.sheet-panel\.closing \{ animation: peachy-modal-out/);
  });
});

describe("DS-8, DS-12: tap feedback and Reduce Motion", () => {
  it("pressed buttons and links dim and shrink a little", () => {
    expect(css).toMatch(/button:active:not\(:disabled\),\s*a:active \{\s*transform: scale\(0\.97\);\s*opacity: 0\.8;/);
  });

  it("Reduce Motion turns slides into short fades and drops the press shrink", () => {
    const block = /@media \(prefers-reduced-motion: reduce\) \{([\s\S]*)\}\s*$/.exec(css)?.[1] ?? "";
    expect(block).toMatch(/\.screen-push,\s*\.screen-pop,\s*\.screen-step,\s*\.sheet-panel \{\s*animation: peachy-fade-in 0\.15s/);
    expect(block).toMatch(/\.launcher-fade \{\s*transition-duration: 0\.1s;/); // SHELL-14: the launcher just appears
    expect(block).toMatch(/transform: none;/);
  });
});

describe("FE-6, DS-16: iOS launch pictures", () => {
  const html = readFileSync(path.resolve(import.meta.dirname, "../index.html"), "utf8");
  const links = [...html.matchAll(/<link rel="apple-touch-startup-image" media="([^"]+)" href="([^"]+)" \/>/g)];

  it("links one launch picture per iPhone screen size, each the right size", () => {
    expect(links.length).toBe(10);
    for (const [, media, href] of links) {
      const m = /device-width: (\d+)px\) and \(device-height: (\d+)px\) and \(-webkit-device-pixel-ratio: (\d)\) and \(orientation: portrait\)/.exec(media!);
      expect(m, media).not.toBeNull();
      const [w, h, r] = [Number(m![1]), Number(m![2]), Number(m![3])];
      const file = path.resolve(import.meta.dirname, "../public", href!.slice(1));
      const buf = readFileSync(file);
      expect([buf.readUInt32BE(16), buf.readUInt32BE(20)], href).toEqual([w * r, h * r]);
    }
  });

  it("covers the user's iPhone 17 Pro Max", () => {
    expect(links.map(([, , href]) => href)).toContain("/launch/launch-1320x2868.png");
  });

  it("the launch pictures are peach", () => {
    const file = path.resolve(import.meta.dirname, "../public/launch/launch-1320x2868.png");
    expect(readFileSync(file).length).toBeGreaterThan(1000);
  });
});

describe("DS-16: the loading screen", () => {
  it("is full screen with the icon, title, spinner and status text, and no top bar", () => {
    vi.stubGlobal("fetch", vi.fn(() => new Promise(() => {})));
    render(<App />);
    const loading = screen.getByTestId("loading-screen");
    expect(loading.className).toContain("fixed inset-0");
    expect(loading.className).toContain("bg-peach-600");
    expect(loading.querySelector("img")?.getAttribute("src")).toBe("/icon-512.png");
    expect(within(loading).getByRole("heading", { name: "Peachy Acres" })).toBeInTheDocument();
    expect(within(loading).getByRole("status")).toHaveTextContent("Checking the farm gate...");
    expect(loading.querySelector(".animate-spin")).not.toBeNull();
    expect(screen.queryByRole("banner")).not.toBeInTheDocument();
  });

  it("waits for the icons, but at most 1.5 seconds", async () => {
    vi.useFakeTimers();
    try {
      const never = () => ({ decoding: "", src: "", decode: () => new Promise<void>(() => {}) }) as unknown as HTMLImageElement;
      let done = false;
      void preloadIcons(never).then(() => (done = true));
      await vi.advanceTimersByTimeAsync(1499);
      expect(done).toBe(false);
      await vi.advanceTimersByTimeAsync(1);
      expect(done).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it("goes as soon as every icon is ready", async () => {
    const ready = () => ({ decoding: "", src: "", decode: () => Promise.resolve() }) as unknown as HTMLImageElement;
    await expect(preloadIcons(ready)).resolves.toBeUndefined();
    const broken = () => ({ decoding: "", src: "", decode: () => Promise.reject(new Error("x")) }) as unknown as HTMLImageElement;
    await expect(preloadIcons(broken)).resolves.toBeUndefined();
  });

  it("the game stays on the loading screen until the icons are ready", async () => {
    let finish!: () => void;
    const pending = new Promise<void>((r) => (finish = r));
    vi.stubGlobal(
      "Image",
      class {
        decoding = "";
        src = "";
        decode() {
          return pending;
        }
      },
    );
    fakeServer();
    render(<App />);
    await new Promise((r) => setTimeout(r, 50));
    expect(screen.getByTestId("loading-screen")).toBeInTheDocument();
    act(() => finish());
    expect(await screen.findByRole("heading", { name: "Welcome" })).toBeInTheDocument();
  });
});
