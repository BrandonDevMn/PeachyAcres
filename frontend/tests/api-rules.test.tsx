import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BUILD_INFO } from "@shared/build-info";
import { API_BASE, ClientOutdatedError, OUTDATED_EVENT, apiFetch, getInventory } from "../src/api";
import App from "../src/App";

// Covers docs/specs/011-api-rules.md, AC-5 and AC-6 (browser side).

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));

afterEach(() => vi.unstubAllGlobals());

describe("AC-5: every request says which build the page is", () => {
  it("prefixes /api/v1 and sends X-Peachy-Build, keeping other headers", async () => {
    const fetchMock = vi.fn(async () => Response.json({}));
    vi.stubGlobal("fetch", fetchMock);
    await apiFetch("/me", { headers: { "content-type": "application/json" } });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(API_BASE).toBe("/api/v1");
    expect(url).toBe("/api/v1/me");
    const headers = new Headers(init.headers);
    expect(headers.get("X-Peachy-Build")).toBe(BUILD_INFO.commit);
    expect(headers.get("content-type")).toBe("application/json");
  });

  it("a 426 throws ClientOutdatedError and announces it", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 426 })));
    const heard = vi.fn();
    window.addEventListener(OUTDATED_EVENT, heard);
    await expect(getInventory()).rejects.toBeInstanceOf(ClientOutdatedError);
    expect(heard).toHaveBeenCalledTimes(1);
    window.removeEventListener(OUTDATED_EVENT, heard);
  });

  it("the app shows the reload screen instead of anything else, and Reload reloads", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 426 })));
    const reload = vi.fn();
    vi.stubGlobal("location", { ...window.location, hostname: "localhost", reload });
    render(<App />);
    expect(await screen.findByRole("heading", { name: "A new version of Peachy Acres is ready." })).toBeInTheDocument();
    expect(screen.queryByText("Can't reach the farm")).not.toBeInTheDocument();
    const button = screen.getByRole("button", { name: "Reload" });
    expect(button.className).toContain("min-h-11");
    await userEvent.click(button);
    expect(reload).toHaveBeenCalled();
  });

  it("an outdated answer later on also wins over the offline screen", async () => {
    let outdated = false;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (outdated) return new Response("", { status: 426 });
        if (url === "/api/v1/me") return Response.json({ error: { code: "not_signed_in", message: "x" } }, { status: 401 });
        return Response.json({});
      }),
    );
    render(<App />);
    await screen.findByRole("button", { name: "Create my farm" });
    outdated = true;
    window.dispatchEvent(new Event(OUTDATED_EVENT));
    expect(await screen.findByRole("heading", { name: "A new version of Peachy Acres is ready." })).toBeInTheDocument();
  });
});
