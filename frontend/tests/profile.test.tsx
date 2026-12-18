import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { updateCharacter } from "../src/api";
import App from "../src/App";
import { TAKEN_MESSAGE } from "../src/components/CharacterScreen";
import { PROFILE } from "../src/menus";

// Covers docs/specs/010-profile.md, AC-1 to AC-5 (browser side). The server's checks are in
// backend/tests/routes/profile.test.ts.

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));

interface Server {
  character: { userName: string; iconId: string };
  names: string[];
  patchStatus?: number;
  takenSuggestion?: string | null;
}

function fakeServer(server: Server) {
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    if (url === "/api/v1/me") return Response.json({ signedIn: true });
    if (url === "/api/v1/me/character" && init?.method === "PATCH") {
      if (server.patchStatus === 409) {
        server.patchStatus = undefined;
        return Response.json(
          { error: { code: "name_taken", message: "Name taken", suggestion: server.takenSuggestion } },
          { status: 409 },
        );
      }
      if (server.patchStatus) return new Response("", { status: server.patchStatus });
      server.character = JSON.parse(String(init.body)) as Server["character"];
      return Response.json({ character: server.character });
    }
    if (url === "/api/v1/me/character") return Response.json({ character: server.character });
    if (url === "/api/v1/me/character/name-suggestion") return Response.json({ userName: server.names.shift() });
    if (url === "/api/v1/me/farm") return Response.json({ farm: { name: "Bramble Farm", iconId: "cottage" } });
    if (url === "/api/v1/health") return Response.json({ ok: true, db: true });
    throw new Error(`unexpected ${url}`);
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => vi.unstubAllGlobals());

const bar = () => screen.getByRole("banner");
const save = () => screen.getByRole("button", { name: "Save changes" });
const grid = () => screen.getByRole("list", { name: "Pick your icon" });

async function onYourPage(server: Server) {
  const fetchMock = fakeServer(server);
  render(<App />);
  await screen.findByRole("heading", { name: "Crossroads" });
  await userEvent.click(within(bar()).getByRole("button", { name: "Open your page" }));
  return fetchMock;
}

async function inProfile(server: Server) {
  const fetchMock = await onYourPage(server);
  await userEvent.click(screen.getByRole("button", { name: /Profile/ }));
  return fetchMock;
}

const ME = () => ({ character: { userName: "SunnyPeach42", iconId: "fox" }, names: ["MossyBadger817", "TidyTulip5"] });

describe("AC-1: your page rows", () => {
  it("Inventory, Profile, Settings, in that order", async () => {
    await onYourPage(ME());
    const rows = within(screen.getByRole("list", { name: "Your things" })).getAllByRole("button");
    expect(rows.map((r) => r.querySelector(".font-bold")?.textContent)).toEqual(["Inventory", "Profile", "Settings"]);
    expect(rows[1]).toHaveTextContent("Your name and picture");
    expect(rows[1]!.querySelector("img")?.getAttribute("src")).toBe("/icons/menu-profile.png");
  });
});

describe("AC-2: the Profile menu", () => {
  it("shows your name, your icon outlined, and a disabled Save changes", async () => {
    await inProfile(ME());
    expect(within(bar()).getByRole("heading", { name: "Profile" })).toBeInTheDocument();
    expect(within(bar()).getAllByRole("img")[1]!.getAttribute("src")).toBe("/icons/menu-profile.png");
    expect(screen.getByLabelText("Your name")).toHaveTextContent("SunnyPeach42");
    expect(within(grid()).getAllByRole("button")).toHaveLength(21);
    expect(within(grid()).getByRole("button", { name: "Fox" })).toHaveAttribute("aria-pressed", "true");
    expect(save()).toBeDisabled();
    expect(within(screen.getByRole("main")).getAllByRole("button")[0]).toHaveAccessibleName("Back to your page");
  });

  it("New name enables Save changes; picking your own icon again does not", async () => {
    await inProfile(ME());
    await userEvent.click(within(grid()).getByRole("button", { name: "Fox" }));
    expect(save()).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "New name" }));
    expect(await screen.findByText("MossyBadger817")).toBeInTheDocument();
    expect(save()).toBeEnabled();
  });

  it("picking another icon enables Save changes", async () => {
    await inProfile(ME());
    await userEvent.click(within(grid()).getByRole("button", { name: "Ghost" }));
    expect(within(grid()).getByRole("button", { name: "Ghost" })).toHaveAttribute("aria-pressed", "true");
    expect(within(grid()).getByRole("button", { name: "Fox" })).toHaveAttribute("aria-pressed", "false");
    expect(save()).toBeEnabled();
  });
});

describe("AC-3: saving", () => {
  it("sends the change, says Saved., and the top bar updates", async () => {
    const fetchMock = await inProfile(ME());
    await userEvent.click(screen.getByRole("button", { name: "New name" }));
    await screen.findByText("MossyBadger817");
    await userEvent.click(within(grid()).getByRole("button", { name: "Frog" }));
    await userEvent.click(save());
    expect(await screen.findByRole("status")).toHaveTextContent("Saved.");
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/v1/me/character",
      expect.objectContaining({ method: "PATCH", body: JSON.stringify({ userName: "MossyBadger817", iconId: "frog" }) }),
    );
    const images = within(bar()).getAllByRole("img");
    expect(images[0]!.getAttribute("src")).toBe("/icons/character-frog.png");
    expect(images[0]!.getAttribute("alt")).toBe("MossyBadger817");
    expect(save()).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "Back to your page" }));
    expect(within(bar()).getByRole("heading", { name: "MossyBadger817" })).toBeInTheDocument();
  });
});

describe("AC-4: a name taken first by someone else", () => {
  it("shows the fresh suggestion with the taken message", async () => {
    await inProfile({ ...ME(), patchStatus: 409, takenSuggestion: "JollyRobin12" });
    await userEvent.click(screen.getByRole("button", { name: "New name" }));
    await screen.findByText("MossyBadger817");
    await userEvent.click(save());
    expect(await screen.findByRole("alert")).toHaveTextContent(TAKEN_MESSAGE);
    expect(screen.getByLabelText("Your name")).toHaveTextContent("JollyRobin12");
    expect(save()).toBeEnabled();
  });

  it("asks for another name itself when the server had none", async () => {
    await inProfile({ ...ME(), patchStatus: 409, takenSuggestion: null });
    await userEvent.click(screen.getByRole("button", { name: "New name" }));
    await screen.findByText("MossyBadger817");
    await userEvent.click(save());
    expect(await screen.findByText("TidyTulip5")).toBeInTheDocument();
  });

  it("other failures go to the offline screen", async () => {
    await inProfile({ ...ME(), patchStatus: 500 });
    await userEvent.click(within(grid()).getByRole("button", { name: "Ghost" }));
    await userEvent.click(save());
    expect(await screen.findByText("Can't reach the farm")).toBeInTheDocument();
  });
});

describe("AC-5: pop-up and tap targets", () => {
  it("the badge icon explains the profile, and every button is at least 44 x 44 points", async () => {
    await inProfile(ME());
    for (const b of screen.getAllByRole("button")) {
      expect(b.className, b.getAttribute("aria-label") ?? b.textContent ?? "").toContain("min-h-11");
    }
    await userEvent.click(within(bar()).getByRole("button", { name: "About your profile" }));
    expect(screen.getByRole("dialog", { name: "Profile" })).toHaveTextContent(PROFILE.info);
    expect(PROFILE.info).toBe("Your profile is your name and picture. Change them here whenever you like.");
  });

  it("updateCharacter treats a 409 that is not name_taken as an error", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ error: { code: "x", message: "x" } }, { status: 409 })));
    await expect(updateCharacter("SunnyPeach42", "fox")).rejects.toThrow("Saving your profile failed: 409");
  });
});
