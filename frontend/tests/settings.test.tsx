import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BUILD_INFO } from "@shared/build-info";
import App from "../src/App";
import AppShell from "../src/components/AppShell";
import { openPlace } from "./helpers/nav";

// Covers docs/design/account.md (browser side). The delete and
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
  await screen.findByRole("heading", { name: "Todos" });
  await openPlace("Settings");
  return fetchMock;
}

describe("ACCOUNT-9: the Settings menu", () => {
  it("Keep the screen awake, Source code, Switch farmer, Log out, Delete this farmer", async () => {
    await inSettings();
    expect(within(bar()).getByRole("heading", { name: "Settings" })).toBeInTheDocument();
    expect(within(bar()).queryByRole("button", { name: /^Back/ })).not.toBeInTheDocument(); // SHELL-6: a launcher page
    const controls = [...main().querySelectorAll("button, a")].map((el) => el.getAttribute("aria-label") ?? el.textContent);
    expect(controls).toEqual([expect.stringContaining("Library"), 
      expect.stringContaining("Keep the screen awake"),
      expect.stringContaining("Reduce motion"),
      expect.stringContaining("Sounds"),
      expect.stringContaining("Music"),
      expect.stringContaining("Offline mode"),
      expect.stringContaining("Beta features"),
      expect.stringContaining("Source code"),
      expect.stringContaining("Switch farmer"),
      "Log out",
      "Delete this farmer",
    ]);
  });

});

describe("ACCOUNT-9: the About row", () => {
  it("Source code looks like the other rows, and there's no Info page", async () => {
    await inSettings();
    const row = screen.getByRole("button", { name: /Switch farmer/ });
    const source = screen.getByRole("link", { name: /Source code/ });
    expect(source.querySelector("img")!.className).toBe(row.querySelector("img")!.className);
    expect(source.className).toContain("px-2 py-2");
    expect(row.className).toContain("px-2 py-2");
    expect(screen.queryByRole("button", { name: /Info/ })).not.toBeInTheDocument();
  });
});

describe("ACCOUNT-12: cancelling the delete", () => {
  async function openConfirm() {
    const fetchMock = await inSettings();
    await userEvent.click(screen.getByRole("button", { name: "Delete this farmer" }));
    const dialog = screen.getByRole("dialog", { name: "Delete SunnyPeach42 and Bramble Farm?" });
    expect(dialog).toHaveTextContent("This erases this farmer, their farm and everything in their backpack. It cannot be undone.");
    return { fetchMock, dialog };
  }
  const deleted = (fetchMock: ReturnType<typeof vi.fn>) =>
    fetchMock.mock.calls.some(([, init]) => (init as RequestInit | undefined)?.method === "DELETE");

  it("Keep playing", async () => {
    const { fetchMock, dialog } = await openConfirm();
    await userEvent.click(within(dialog).getByRole("button", { name: "Keep playing" }));
    // The sheet slides down first (docs/ux/design-system.md), then goes away.
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(deleted(fetchMock)).toBe(false);
  });

  it("tapping outside", async () => {
    const { fetchMock } = await openConfirm();
    await userEvent.click(screen.getByTestId("dialog-backdrop"));
    // The sheet slides down first (docs/ux/design-system.md), then goes away.
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(deleted(fetchMock)).toBe(false);
  });

  it("Escape", async () => {
    const { fetchMock } = await openConfirm();
    await userEvent.keyboard("{Escape}");
    // The sheet slides down first (docs/ux/design-system.md), then goes away.
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(deleted(fetchMock)).toBe(false);
  });
});

describe("ACCOUNT-14: after deleting the only farmer", () => {
  it("shows Your farm is gone with the passkey steps, and Start over goes to sign-in", async () => {
    const fetchMock = await inSettings();
    await userEvent.click(screen.getByRole("button", { name: "Delete this farmer" }));
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Delete this farmer" }));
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
    await userEvent.click(screen.getByRole("button", { name: "Delete this farmer" }));
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Delete this farmer" }));
    expect(await screen.findByText("Can't reach the farm")).toBeInTheDocument();
  });
});

describe("FE-11: tap targets", () => {
  it("every button and link in Settings and the pop-up is at least 44 x 44 points", async () => {
    await inSettings();
    const check = () => {
      for (const el of document.querySelectorAll("main button, main a, header button, [role=dialog] button")) {
        expect(el.className, el.getAttribute("aria-label") ?? el.textContent ?? "").toContain("min-h-11");
        expect(el.className).toContain("min-w-11");
      }
    };
    check();
    await userEvent.click(screen.getByRole("button", { name: "Delete this farmer" }));
    check();
  });
});

describe("no version numbers", () => {
  it("the plain bar shows only the title", () => {
    render(<AppShell>x</AppShell>);
    expect(screen.getByRole("banner").textContent).toBe("Peachy Acres");
    expect(document.body.textContent).not.toMatch(/v\d+\.\d{2}/);
  });
});

describe("ACCOUNT-11: the source code link", () => {
  it("links to the GitHub repo and opens outside the game", async () => {
    await inSettings();
    const link = screen.getByRole("link", { name: /Source code/ });
    expect(link).toHaveAttribute("href", "https://github.com/BrandonDevMn/PeachyAcres");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
    expect(link).toHaveTextContent("See how the game is made");
  });
});
