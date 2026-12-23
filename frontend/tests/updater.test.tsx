import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BUILD_INFO } from "@shared/build-info";
import App from "../src/App";
import { getBuildInfo } from "../src/api";
import UpdaterScreen, { formatStamp, stampRows } from "../src/components/UpdaterScreen";
import { INSTALL_WAIT_MS, TAKEOVER_WAIT_MS, checkForUpdate } from "../src/pwa/updater";
import { fakePlayerServer } from "./helpers/fakePlayer";
import { openPlace } from "./helpers/nav";

// Covers docs/ux/misc.md MISC-5 to MISC-8, and the checking half of docs/tech/frontend.md FE-14.

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));

const STAMP = { time: "2026-12-18T21:42:00.000Z", commit: "6ead015" };
const server = (stamp: unknown, status = 200) => vi.stubGlobal("fetch", vi.fn(async () => (status === 200 ? Response.json(stamp) : new Response("", { status }))));

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("MISC-5, MISC-6: the Updater page", () => {
  it("opens from Miscellaneous with its picture, banner and stamps", async () => {
    fakePlayerServer();
    const player = globalThis.fetch;
    vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => (url === "/api/v1/version" ? Response.json(STAMP) : player(url, init))));
    render(<App />);
    await screen.findByRole("heading", { name: "Todos" });
    await openPlace("Updater");
    expect(screen.getByTestId("location-banner").querySelector("img")).toHaveAttribute("src", "/farm/updater-banner.webp");
    expect(await screen.findByText(formatStamp(STAMP))).toBeInTheDocument();
    // The page's own stamp: never assert a fixed value (docs/tech/deploy.md).
    expect(screen.getByText(BUILD_INFO.commit)).toBeInTheDocument();
  });

  it("the date, time and build in the phone's timezone; a local build says so", () => {
    const part = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(undefined, o).format(new Date(STAMP.time));
    expect(stampRows(STAMP)).toEqual([["Date", part({ dateStyle: "long" })], ["Time", part({ timeStyle: "short" })], ["Build", "6ead015"]]);
    expect(stampRows({ time: null, commit: "dev" }).map((r) => r[1])).toEqual(["Development build", "Development build", "dev"]);
    expect(formatStamp(STAMP)).toBe(`${part({ dateStyle: "medium", timeStyle: "short" })} · 6ead015`);
    expect(formatStamp({ time: null, commit: "dev" })).toBe("Development build");
  });
});

describe("MISC-7, MISC-8: the button", () => {
  it("says when it's the latest", async () => {
    server(BUILD_INFO);
    render(<UpdaterScreen />);
    await userEvent.click(screen.getByRole("button", { name: "Check for update" }));
    expect(await screen.findByText("You have the latest version.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Check for update" })).toBeEnabled();
  });

  it("says when it couldn't check, and the server's line is unknown", async () => {
    server(null, 503);
    render(<UpdaterScreen />);
    expect(await screen.findByText("unknown")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Check for update" }));
    expect(await screen.findByText("Couldn't check. Try again in a moment.")).toBeInTheDocument();
    await expect(getBuildInfo()).rejects.toThrow("Version failed: 503");
  });

  it("finding one, it updates by itself", async () => {
    server({ ...STAMP, commit: "newer" });
    const noisy = vi.spyOn(console, "error").mockImplementation(() => {}); // jsdom can't reload
    render(<UpdaterScreen />);
    await userEvent.click(screen.getByRole("button", { name: "Check for update" }));
    expect(await screen.findByText("Found one! The game will start again in a moment.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Updating…" })).toBeDisabled();
    noisy.mockRestore();
  });
});

describe("FE-14, MISC-7: checkForUpdate", () => {
  const worker = (state = "installed") => {
    let changed = () => {};
    return { state, postMessage: vi.fn(), addEventListener: (_: string, l: () => void) => void (changed = l), change: () => changed() };
  };
  type W = ReturnType<typeof worker>;
  const reg = (over: { waiting?: W | null; installing?: W | null; update?: () => Promise<unknown> } = {}) => ({ waiting: null as W | null, installing: null as W | null, update: vi.fn(async () => undefined), ...over });
  const run = (r: ReturnType<typeof reg> | undefined, running = "old") => {
    const reload = vi.fn();
    const onFound = vi.fn();
    return { reload, onFound, answer: checkForUpdate({ running, registration: async () => r as never, reload, onFound }) };
  };

  it("the same commit is the latest, and nothing reloads", async () => {
    server(STAMP);
    const { answer, reload, onFound } = run(reg(), "6ead015");
    expect(await answer).toBe("latest");
    expect(reload).not.toHaveBeenCalled();
    expect(onFound).not.toHaveBeenCalled();
  });

  it("the same commit with its worker still waiting puts it in place", async () => {
    server(STAMP);
    const waiting = worker();
    expect(await run(reg({ waiting }), "6ead015").answer).toBe("updating");
    expect(waiting.postMessage).toHaveBeenCalledWith({ type: "SKIP_WAITING" });
  });

  it("downloads the new worker, waits for it, tells it to take over, and reloads if it doesn't", async () => {
    vi.useFakeTimers();
    server(STAMP);
    const incoming = worker("installing");
    const r = reg();
    r.update = vi.fn(async () => void (r.installing = incoming));
    const { answer, reload, onFound } = run(r);
    await act(() => vi.advanceTimersByTimeAsync(10));
    expect(onFound).toHaveBeenCalled();
    expect(incoming.postMessage).not.toHaveBeenCalled();
    r.waiting = incoming;
    incoming.change();
    expect(await answer).toBe("updating");
    expect(incoming.postMessage).toHaveBeenCalledWith({ type: "SKIP_WAITING" });
    expect(reload).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(TAKEOVER_WAIT_MS);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("a download that takes too long, a failed one, or no worker at all: just reload", async () => {
    vi.useFakeTimers();
    server(STAMP);
    const slow = run(reg({ installing: worker("installing") }));
    await vi.advanceTimersByTimeAsync(INSTALL_WAIT_MS + 10);
    expect(await slow.answer).toBe("updating");
    expect(slow.reload).toHaveBeenCalledTimes(1);
    for (const r of [reg({ update: vi.fn(async () => Promise.reject(new Error("no"))) }), undefined]) {
      const next = run(r);
      expect(await next.answer).toBe("updating");
      expect(next.reload).toHaveBeenCalledTimes(1);
    }
  });
});
