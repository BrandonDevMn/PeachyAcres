import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { OUTDATED_EVENT, RATE_LIMITED_EVENT, RateLimitedError, getInventory } from "../src/api";
import App from "../src/App";

// docs/tech/frontend.md FE-17 (the server side is BE-15 to BE-18).

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));

afterEach(() => vi.unstubAllGlobals());

const limited = () =>
  Response.json(
    { error: { code: "rate_limited", message: "Too many requests. Wait a minute and try again." } },
    { status: 429, headers: { "Retry-After": "60" } },
  );
const signedOut = () => Response.json({ error: { code: "not_signed_in", message: "x" } }, { status: 401 });

describe("FE-17: the app shows the slow-down screen on 429", () => {
  it("a 429 throws RateLimitedError and announces it", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => limited()));
    const heard = vi.fn();
    window.addEventListener(RATE_LIMITED_EVENT, heard);
    await expect(getInventory()).rejects.toBeInstanceOf(RateLimitedError);
    expect(heard).toHaveBeenCalledTimes(1);
    window.removeEventListener(RATE_LIMITED_EVENT, heard);
  });

  it("shows 'Slow down a little.' instead of 'Can't reach the farm', and Try again retries", async () => {
    let busy = true;
    const fetchMock = vi.fn(async (url: string) => {
      if (busy) return limited();
      if (url === "/api/v1/me") return signedOut();
      return Response.json({});
    });
    vi.stubGlobal("fetch", fetchMock);
    render(<App />);
    expect(await screen.findByRole("heading", { name: "Slow down a little." })).toBeInTheDocument();
    expect(screen.getByText("Too many requests. Wait a minute and try again.")).toBeInTheDocument();
    expect(screen.queryByText("Can't reach the farm")).not.toBeInTheDocument();
    busy = false;
    const button = screen.getByRole("button", { name: "Try again" });
    expect(button.className).toContain("min-h-11");
    await userEvent.click(button);
    expect(await screen.findByRole("button", { name: "Create my farm" })).toBeInTheDocument();
  });

  it("a 429 later on (after a screen is up) also shows it", async () => {
    vi.stubGlobal("fetch", vi.fn(async (url: string) => (url === "/api/v1/me" ? signedOut() : Response.json({}))));
    render(<App />);
    await screen.findByRole("button", { name: "Create my farm" });
    act(() => window.dispatchEvent(new Event(RATE_LIMITED_EVENT)));
    expect(await screen.findByRole("heading", { name: "Slow down a little." })).toBeInTheDocument();
  });

  it("the reload screen still wins over it", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 426 })));
    render(<App />);
    await screen.findByRole("heading", { name: "A new version of Peachy Acres is ready." });
    act(() => window.dispatchEvent(new Event(RATE_LIMITED_EVENT)));
    expect(screen.getByRole("heading", { name: "A new version of Peachy Acres is ready." })).toBeInTheDocument();
    expect(screen.queryByText("Slow down a little.")).not.toBeInTheDocument();
  });

  it("a later 426 replaces it with the reload screen", async () => {
    vi.stubGlobal("fetch", vi.fn(async (url: string) => (url === "/api/v1/me" ? signedOut() : Response.json({}))));
    render(<App />);
    await screen.findByRole("button", { name: "Create my farm" });
    act(() => window.dispatchEvent(new Event(RATE_LIMITED_EVENT)));
    await screen.findByRole("heading", { name: "Slow down a little." });
    act(() => window.dispatchEvent(new Event(OUTDATED_EVENT)));
    expect(await screen.findByRole("heading", { name: "A new version of Peachy Acres is ready." })).toBeInTheDocument();
  });
});
