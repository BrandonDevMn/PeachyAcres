import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../src/App";

// docs/tech/frontend.md: the platform rules (FE-3, FE-4, FE-11, FE-13, FE-14) as wired into the app.

const registerMock = vi.hoisted(() => vi.fn(async () => undefined));
vi.mock("../src/pwa/register", () => ({ registerServiceWorker: registerMock }));

const IPHONE_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1";

/**
 * Every request gets `impl`'s answer, except that a working server also reports an existing
 * character (docs/design/player.md) and a set-up farm (docs/design/player.md), so these tests reach the game. Failures and hangs pass through.
 */
function mockFetch(impl: () => Promise<Response>) {
  let current = impl;
  const SET_UP: Record<string, object> = {
    "/api/v1/me/character": { character: { userName: "SunnyPeach42", iconId: "fox" } },
    "/api/v1/me/farm": { farm: { name: "Bramble Farm", iconId: "cottage" } },
  };
  const fn = vi.fn((url: string) =>
    SET_UP[url] ? current().then((r) => (r.ok ? Response.json(SET_UP[url]) : r)) : current(),
  );
  vi.stubGlobal("fetch", fn);
  /** Changes the answer for later requests, keeping the character rule above. */
  return Object.assign(fn, { use: (next: () => Promise<Response>) => (current = next) });
}

function stubMatchMedia(matches: boolean) {
  vi.stubGlobal("matchMedia", () => ({
    matches,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
}

beforeEach(() => {
  localStorage.clear();
  registerMock.mockClear();
});
afterEach(() => vi.unstubAllEnvs());

describe("App", () => {
  it("shows the game title on the full-screen loading screen, without the top bar (docs/ux/design-system.md)", () => {
    mockFetch(() => new Promise(() => {})); // never resolves
    render(<App />);
    expect(screen.getByRole("heading", { name: "Peachy Acres" })).toBeInTheDocument();
    expect(screen.getByTestId("loading-screen")).toBeInTheDocument();
    expect(screen.queryByRole("banner")).not.toBeInTheDocument();
  });

  it("shows the game inside the app shell once it is ready", async () => {
    mockFetch(async () => Response.json({ ok: true, db: true }));
    render(<App />);
    expect(await screen.findByRole("banner")).toBeInTheDocument();
    expect(screen.getByRole("main")).toBeInTheDocument();
  });

  it("shows a checking message while waiting for the server", () => {
    mockFetch(() => new Promise(() => {}));
    render(<App />);
    expect(screen.getByRole("status")).toHaveTextContent("Checking the farm gate...");
  });

  it("says the farm is open when the server and database are healthy", async () => {
    mockFetch(async () => Response.json({ ok: true, db: true }));
    render(<App />);
    expect(await screen.findByRole("list", { name: "Todos" })).toBeInTheDocument();
  });

  it("says the farm is closed when the database is down", async () => {
    mockFetch(async () => Response.json({ ok: true, db: false }));
    render(<App />);
    expect(await screen.findByText("The farm is closed. Try again soon.")).toBeInTheDocument();
  });

  it("ignores a response that arrives after unmounting", async () => {
    let resolve!: (r: Response) => void;
    mockFetch(() => new Promise<Response>((r) => (resolve = r)));
    const { unmount } = render(<App />);
    unmount();
    resolve(Response.json({ ok: true, db: true }));
    await Promise.resolve();
    expect(screen.queryByRole("list", { name: "Paths" })).not.toBeInTheDocument();
  });

  it("ignores a failure that arrives after unmounting", async () => {
    let reject!: (e: Error) => void;
    mockFetch(() => new Promise<Response>((_, rej) => (reject = rej)));
    const { unmount } = render(<App />);
    unmount();
    reject(new Error("late failure"));
    await Promise.resolve();
    expect(screen.queryByText("Can't reach the farm")).not.toBeInTheDocument();
  });
});

describe("AC-6: offline", () => {
  it("shows the offline screen when the request fails", async () => {
    mockFetch(async () => {
      throw new Error("network down");
    });
    render(<App />);
    expect(await screen.findByText("Can't reach the farm")).toBeInTheDocument();
  });

  it("shows the offline screen when the server answers with an error", async () => {
    mockFetch(async () => new Response("bad gateway", { status: 502 }));
    render(<App />);
    expect(await screen.findByText("Can't reach the farm")).toBeInTheDocument();
  });

  it("retries when the player taps Try again, and recovers", async () => {
    const fetchMock = mockFetch(async () => {
      throw new Error("network down");
    });
    render(<App />);
    await screen.findByText("Can't reach the farm");

    fetchMock.use(async () => Response.json({ ok: true, db: true }));
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByRole("list", { name: "Todos" })).toBeInTheDocument();
    // One failed session check, then session, character (docs/design/player.md), farm (docs/design/player.md) and health,
    // then (SHELL-10) the game reads the backpack, the plots, the barns, the coops, the dogs, the mailbox, the workbench (docs/design/crafting.md), the kitchen (kitchen.md), the smelters (smelters.md), the creameries (creameries.md), the jobs and the blessing (docs/design/news-board.md), the
    // skills (docs/design/skills.md), the stages (docs/design/stages.md), and whether a battle is going on (docs/design/combat.md).
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(20));
  });
});

describe("AC-8: landscape", () => {
  it("covers the app with the rotate prompt when a phone is sideways", async () => {
    stubMatchMedia(true);
    mockFetch(async () => Response.json({ ok: true, db: true }));
    render(<App />);
    expect(screen.getByRole("alert")).toHaveTextContent("Please rotate your phone");
    vi.unstubAllGlobals();
  });
});

describe("PWA-only gate", () => {
  const LIVE_HOST = "peachyacres.2cgyzybd7r.workers.dev";
  const ANDROID_UA = "Mozilla/5.0 (Linux; Android 15; Pixel 9) Chrome/130 Mobile Safari/537.36";

  // The media queries the app asks, answered one by one.
  function stubPhone(opts: { phone: boolean; standalone?: boolean; sideways?: boolean }) {
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: query.includes("display-mode")
        ? Boolean(opts.standalone)
        : query.includes("orientation")
          ? Boolean(opts.sideways)
          : opts.phone,
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
  }

  function onHost(hostname: string) {
    vi.stubGlobal("location", { ...window.location, hostname });
  }

  it("G-AC-1: shows the install page instead of the game, and asks the server nothing", () => {
    vi.spyOn(window.navigator, "userAgent", "get").mockReturnValue(IPHONE_UA);
    stubPhone({ phone: true });
    onHost(LIVE_HOST);
    const fetchMock = mockFetch(() => new Promise(() => {}));
    render(<App />);
    expect(screen.getByRole("heading", { name: "Peachy Acres plays as an app" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Peachy Acres" })).not.toBeInTheDocument();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("G-AC-2: shows the game when launched from the Home Screen", async () => {
    vi.spyOn(window.navigator, "userAgent", "get").mockReturnValue(IPHONE_UA);
    stubPhone({ phone: true, standalone: true });
    onHost(LIVE_HOST);
    mockFetch(async () => Response.json({ ok: true, db: true }));
    render(<App />);
    expect(await screen.findByRole("list", { name: "Todos" })).toBeInTheDocument();
    expect(screen.queryByText("Peachy Acres plays as an app")).not.toBeInTheDocument();
  });

  it("G-AC-4: the old install hint banner is gone", () => {
    vi.spyOn(window.navigator, "userAgent", "get").mockReturnValue(IPHONE_UA);
    stubPhone({ phone: true, standalone: true });
    onHost(LIVE_HOST);
    mockFetch(() => new Promise(() => {}));
    render(<App />);
    expect(screen.queryByText(/Install Peachy Acres/)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Dismiss" })).not.toBeInTheDocument();
  });

  it("G-AC-5: the rotate screen still covers the install page on a sideways phone", () => {
    vi.spyOn(window.navigator, "userAgent", "get").mockReturnValue(IPHONE_UA);
    stubPhone({ phone: true, sideways: true });
    onHost(LIVE_HOST);
    mockFetch(() => new Promise(() => {}));
    render(<App />);
    expect(screen.getByRole("alert")).toHaveTextContent("Please rotate your phone");
    expect(screen.getByRole("heading", { name: "Peachy Acres plays as an app" })).toBeInTheDocument();
  });

  it("G-AC-7: desktop browsers are not gated", async () => {
    vi.spyOn(window.navigator, "userAgent", "get").mockReturnValue("Mozilla/5.0 (Windows NT 10.0) Chrome/130");
    stubPhone({ phone: false });
    onHost(LIVE_HOST);
    mockFetch(async () => Response.json({ ok: true, db: true }));
    render(<App />);
    expect(await screen.findByRole("list", { name: "Todos" })).toBeInTheDocument();
  });

  it("G-AC-8: local dev skips the gate on a phone-sized browser", async () => {
    vi.spyOn(window.navigator, "userAgent", "get").mockReturnValue(IPHONE_UA);
    stubPhone({ phone: true });
    onHost("localhost");
    mockFetch(async () => Response.json({ ok: true, db: true }));
    render(<App />);
    expect(await screen.findByRole("list", { name: "Todos" })).toBeInTheDocument();
  });

  it("G-AC-9: Android gets the Android steps", () => {
    vi.spyOn(window.navigator, "userAgent", "get").mockReturnValue(ANDROID_UA);
    stubPhone({ phone: true });
    onHost(LIVE_HOST);
    mockFetch(() => new Promise(() => {}));
    render(<App />);
    expect(screen.getByText(/Install app/)).toBeInTheDocument();
  });
});

describe("AC-10: updates", () => {
  it("does not register the service worker outside production builds", () => {
    mockFetch(() => new Promise(() => {}));
    render(<App />);
    expect(registerMock).not.toHaveBeenCalled();
  });

  it("registers the service worker in production and offers the reload prompt", async () => {
    vi.stubEnv("PROD", true);
    mockFetch(async () => Response.json({ ok: true, db: true }));
    render(<App />);
    expect(registerMock).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(/new version/i)).not.toBeInTheDocument();

    const apply = vi.fn();
    const call = registerMock.mock.calls[0] as unknown as [{ onUpdate: (apply: () => void) => void }];
    act(() => call[0].onUpdate(apply));

    const button = await screen.findByRole("button", { name: "Reload" });
    await userEvent.click(button);
    expect(apply).toHaveBeenCalledTimes(1);
  });
});

describe("AC-4: tap targets across every screen state", () => {
  it("FE-11: keeps all buttons at least 44 x 44 points", async () => {
    vi.stubEnv("PROD", true);
    stubMatchMedia(false);
    mockFetch(async () => {
      throw new Error("network down");
    });
    render(<App />);
    const call = registerMock.mock.calls[0] as unknown as [{ onUpdate: (apply: () => void) => void }];
    act(() => call[0].onUpdate(() => {}));
    await screen.findByText("Can't reach the farm");
    await screen.findByRole("button", { name: "Reload" });

    const buttons = screen.getAllByRole("button");
    expect(buttons.length).toBeGreaterThanOrEqual(2); // Try again, Reload
    for (const b of buttons) {
      expect(b.className, b.textContent ?? "").toContain("min-h-11");
      expect(b.className, b.textContent ?? "").toContain("min-w-11");
    }
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });
});
