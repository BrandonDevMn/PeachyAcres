import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BUILD_INFO } from "@shared/build-info";
import { getBuildInfo } from "../src/api";
import App from "../src/App";
import AppShell from "../src/components/AppShell";
import { formatStamp } from "../src/components/InfoScreen";
import { INFO, SETTINGS } from "../src/menus";

// Covers docs/specs/009-settings.md, AC-1 to AC-3 and AC-5 to AC-10 (browser side). The delete and
// the version endpoint are in backend/tests/routes/settings.test.ts.

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));

const SERVER_STAMP = { time: "2026-12-18T21:42:00.000Z", commit: "6ead015" };

function fakeServer(opts: { deleteStatus?: number; versionStatus?: number } = {}) {
  let signedIn = true;
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    if (url === "/api/v1/me" && init?.method === "DELETE") {
      if (opts.deleteStatus) return new Response("", { status: opts.deleteStatus });
      signedIn = false;
      return new Response(null, { status: 204 });
    }
    if (url === "/api/v1/me") return signedIn ? Response.json({ signedIn: true }) : Response.json({ error: "x" }, { status: 401 });
    if (url === "/api/v1/me/character") return Response.json({ character: { userName: "SunnyPeach42", iconId: "fox" } });
    if (url === "/api/v1/me/farm") return Response.json({ farm: { name: "Bramble Farm", iconId: "cottage" } });
    if (url === "/api/v1/health") return Response.json({ ok: true, db: true });
    if (url === "/api/v1/version") {
      if (opts.versionStatus) return new Response("", { status: opts.versionStatus });
      return Response.json(SERVER_STAMP);
    }
    throw new Error(`unexpected ${url}`);
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => vi.unstubAllGlobals());

const bar = () => screen.getByRole("banner");
const main = () => screen.getByRole("main");

async function inSettings(opts: Parameters<typeof fakeServer>[0] = {}) {
  const fetchMock = fakeServer(opts);
  render(<App />);
  await screen.findByRole("heading", { name: "Crossroads" });
  await userEvent.click(within(bar()).getByRole("button", { name: "Open your page" }));
  await userEvent.click(screen.getByRole("button", { name: /Settings/ }));
  return fetchMock;
}

describe("AC-1: your page", () => {
  it("lists Inventory, then (spec 010) Profile, then Settings", async () => {
    fakeServer();
    render(<App />);
    await screen.findByRole("heading", { name: "Crossroads" });
    await userEvent.click(within(bar()).getByRole("button", { name: "Open your page" }));
    const rows = within(screen.getByRole("list", { name: "Your things" })).getAllByRole("button");
    expect(rows.map((r) => r.querySelector(".font-bold")?.textContent)).toEqual(["Inventory", "Profile", "Settings"]); // Profile from spec 010
    expect(rows[2]).toHaveTextContent("Game options");
    expect(rows[2]!.querySelector("img")?.getAttribute("src")).toBe("/icons/menu-settings.png");
  });
});

describe("AC-2: the Settings menu", () => {
  it("bar, pop-up, back row, Info, Source code, Delete my character", async () => {
    await inSettings();
    expect(within(bar()).getByRole("heading", { name: "Settings" })).toBeInTheDocument();
    expect(within(bar()).getAllByRole("img")[1]!.getAttribute("src")).toBe("/icons/menu-settings.png");
    const controls = [...main().querySelectorAll("button, a")].map((el) => el.getAttribute("aria-label") ?? el.textContent);
    expect(controls).toEqual([
      "Back to your page",
      expect.stringContaining("Info"),
      expect.stringContaining("Source code"),
      "Delete my character",
    ]);
    await userEvent.click(within(bar()).getByRole("button", { name: "About settings" }));
    expect(screen.getByRole("dialog", { name: "Settings" })).toHaveTextContent(SETTINGS.info);
    expect(SETTINGS.info).toBe("Settings for your game. More options are coming soon.");
  });

  it("the back row returns to your page", async () => {
    await inSettings();
    await userEvent.click(screen.getByRole("button", { name: "Back to your page" }));
    expect(within(bar()).getByRole("heading", { name: "SunnyPeach42" })).toBeInTheDocument();
  });
});

describe("AC-3: cancelling the delete", () => {
  async function openConfirm() {
    const fetchMock = await inSettings();
    await userEvent.click(screen.getByRole("button", { name: "Delete my character" }));
    const dialog = screen.getByRole("dialog", { name: "Delete everything?" });
    expect(dialog).toHaveTextContent("This erases your character, your farm and everything in your backpack. It cannot be undone.");
    return { fetchMock, dialog };
  }
  const deleted = (fetchMock: ReturnType<typeof vi.fn>) =>
    fetchMock.mock.calls.some(([, init]) => (init as RequestInit | undefined)?.method === "DELETE");

  it("Keep playing", async () => {
    const { fetchMock, dialog } = await openConfirm();
    await userEvent.click(within(dialog).getByRole("button", { name: "Keep playing" }));
    // The sheet slides down first (spec 014), then goes away.
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(deleted(fetchMock)).toBe(false);
  });

  it("tapping outside", async () => {
    const { fetchMock } = await openConfirm();
    await userEvent.click(screen.getByTestId("dialog-backdrop"));
    // The sheet slides down first (spec 014), then goes away.
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(deleted(fetchMock)).toBe(false);
  });

  it("Escape", async () => {
    const { fetchMock } = await openConfirm();
    await userEvent.keyboard("{Escape}");
    // The sheet slides down first (spec 014), then goes away.
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(deleted(fetchMock)).toBe(false);
  });
});

describe("AC-5: after Delete everything", () => {
  it("shows Your farm is gone with the passkey steps, and Start over goes to sign-in", async () => {
    const fetchMock = await inSettings();
    await userEvent.click(screen.getByRole("button", { name: "Delete my character" }));
    await userEvent.click(screen.getByRole("button", { name: "Delete everything" }));
    expect(await screen.findByRole("heading", { name: "Your farm is gone." })).toBeInTheDocument();
    expect(
      screen.getByText("To finish, remove the Peachy Acres passkey from your phone: Settings, Passwords, Peachy Acres."),
    ).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith("/api/v1/me", expect.objectContaining({ method: "DELETE" }));
    expect(within(bar()).getByRole("heading", { name: "Peachy Acres" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Start over" }));
    expect(await screen.findByRole("button", { name: "Create my farm" })).toBeInTheDocument();
  });

  it("a failed delete shows the offline screen", async () => {
    await inSettings({ deleteStatus: 500 });
    await userEvent.click(screen.getByRole("button", { name: "Delete my character" }));
    await userEvent.click(screen.getByRole("button", { name: "Delete everything" }));
    expect(await screen.findByText("Can't reach the farm")).toBeInTheDocument();
  });
});

describe("AC-6: tap targets", () => {
  it("every button and link in Settings and the pop-up is at least 44 x 44 points", async () => {
    await inSettings();
    const check = () => {
      for (const el of document.querySelectorAll("main button, main a, header button, [role=dialog] button")) {
        expect(el.className, el.getAttribute("aria-label") ?? el.textContent ?? "").toContain("min-h-11");
        expect(el.className).toContain("min-w-11");
      }
    };
    check();
    await userEvent.click(screen.getByRole("button", { name: "Delete my character" }));
    check();
  });
});

describe("AC-7 and AC-8: the Info page", () => {
  it("opens from Settings, shows both stamps, and its back row returns to Settings", async () => {
    await inSettings();
    await userEvent.click(screen.getByRole("button", { name: /Info/ }));
    expect(within(bar()).getByRole("heading", { name: "Info" })).toBeInTheDocument();
    expect(await screen.findByText(formatStamp(SERVER_STAMP))).toBeInTheDocument();
    expect(screen.getByText("Game (frontend)")).toBeInTheDocument();
    expect(screen.getByText("Server (backend)")).toBeInTheDocument();
    // The page's own stamp: "Development build" locally, the real stamp on Cloudflare's build (which
    // writes it before the tests run). Never assert a fixed value here.
    expect(screen.getByText(formatStamp(BUILD_INFO))).toBeInTheDocument();
    await userEvent.click(within(bar()).getByRole("button", { name: "About this build" }));
    expect(screen.getByRole("dialog", { name: "Info" })).toHaveTextContent(INFO.info);
    expect(INFO.info).toBe("When this copy of the game was built. Handy when something looks wrong.");
    await userEvent.click(screen.getByRole("button", { name: "Got it" }));
    await userEvent.click(screen.getByRole("button", { name: "Back to settings" }));
    expect(within(bar()).getByRole("heading", { name: "Settings" })).toBeInTheDocument();
  });

  it("says unknown when the server can't be reached", async () => {
    await inSettings({ versionStatus: 503 });
    await userEvent.click(screen.getByRole("button", { name: /Info/ }));
    expect(await screen.findByText("unknown")).toBeInTheDocument();
  });

  it("formats stamps in the phone's timezone, with the commit", () => {
    const expected = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(
      new Date(SERVER_STAMP.time),
    );
    expect(formatStamp(SERVER_STAMP)).toBe(`${expected} · 6ead015`);
    expect(formatStamp({ time: null, commit: "dev" })).toBe("Development build");
  });

  it("getBuildInfo throws on a server error", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 500 })));
    await expect(getBuildInfo()).rejects.toThrow("Version failed: 500");
  });
});

describe("AC-9: no version numbers", () => {
  it("the plain bar shows only the title", () => {
    render(<AppShell>x</AppShell>);
    expect(screen.getByRole("banner").textContent).toBe("Peachy Acres");
    expect(document.body.textContent).not.toMatch(/v\d+\.\d{2}/);
  });
});

describe("AC-10: the source code link", () => {
  it("links to the GitHub repo and opens outside the game", async () => {
    await inSettings();
    const link = screen.getByRole("link", { name: /Source code/ });
    expect(link).toHaveAttribute("href", "https://github.com/BrandonDevMn/PeachyAcres");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
    expect(link).toHaveTextContent("See how the game is made");
  });
});
