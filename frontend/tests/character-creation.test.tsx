import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { readdirSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ICON_IDS } from "@shared/icons";
import { getCharacter, saveCharacter, suggestName } from "../src/api";
import App from "../src/App";
import { iconLabel } from "../src/components/CharacterScreen";

// Covers docs/specs/003-character-creation.md, AC-1, AC-3 to AC-5, AC-7 and AC-9 (browser side).
// Name rules and the server checks are in backend/tests/game and backend/tests/routes.

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));

interface Server {
  character: { userName: string; iconId: string } | null;
  names: string[];
  saveStatus?: number;
  takenSuggestion?: string | null;
  nameStatus?: number;
}

/** A signed-in farm's server. Saving moves `character` from null to the saved one. */
function fakeServer(server: Server) {
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    if (url === "/api/v1/me") return Response.json({ signedIn: true });
    if (url === "/api/v1/health") return Response.json({ ok: true, db: true });
    if (url === "/api/v1/me/character/name-suggestion") {
      if (server.nameStatus) return new Response("", { status: server.nameStatus });
      return Response.json({ userName: server.names.shift() });
    }
    if (url === "/api/v1/me/character" && init?.method === "POST") {
      const body = JSON.parse(String(init.body)) as { userName: string; iconId: string };
      if (server.saveStatus === 409) {
        server.saveStatus = undefined;
        return Response.json({ error: { code: "name_taken", message: "That name is taken", suggestion: server.takenSuggestion } }, { status: 409 });
      }
      if (server.saveStatus) return new Response("", { status: server.saveStatus });
      server.character = body;
      return Response.json({ character: body });
    }
    if (url === "/api/v1/me/character") return Response.json({ character: server.character });
    if (url === "/api/v1/me/farm") return Response.json({ farm: { name: "Bramble Farm", iconId: "cottage" } });
    throw new Error(`unexpected ${url}`);
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => vi.unstubAllGlobals());

const startButton = () => screen.getByRole("button", { name: "Start farming" });

describe("AC-1: who sees the character screen", () => {
  it("a signed-in farm without a character, instead of the game", async () => {
    fakeServer({ character: null, names: ["CozyOtter7"] });
    render(<App />);
    expect(await screen.findByRole("heading", { name: "Create your character" })).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Paths" })).not.toBeInTheDocument();
  });

  it("not a farm that already has one", async () => {
    fakeServer({ character: { userName: "SunnyPeach42", iconId: "fox" }, names: [] });
    render(<App />);
    expect(await screen.findByRole("list", { name: "Paths" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Create your character" })).not.toBeInTheDocument();
  });
});

describe("AC-3: the dice suggests a name (spec 047: into the text box)", () => {
  it("shows the server's suggestion and a new one on each tap", async () => {
    fakeServer({ character: null, names: ["CozyOtter7", "MossyBadger817"] });
    render(<App />);
    expect(await screen.findByDisplayValue("CozyOtter7")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Suggest a name" }));
    expect(await screen.findByDisplayValue("MossyBadger817")).toBeInTheDocument();
  });
});

describe("AC-4: icons", () => {
  it("shows all 21, and Start farming waits for a pick", async () => {
    fakeServer({ character: null, names: ["CozyOtter7"] });
    render(<App />);
    await screen.findByDisplayValue("CozyOtter7");
    const grid = screen.getByRole("list", { name: "Pick your icon" });
    const icons = within(grid).getAllByRole("button");
    expect(icons).toHaveLength(21);
    expect(startButton()).toBeDisabled();
    for (const b of icons) expect(b).toHaveAttribute("aria-pressed", "false");

    await userEvent.click(within(grid).getByRole("button", { name: "Plague doctor" }));
    expect(within(grid).getByRole("button", { name: "Plague doctor" })).toHaveAttribute("aria-pressed", "true");
    expect(within(grid).getByRole("button", { name: "Plague doctor" }).className).toContain("ring-4");
    expect(startButton()).toBeEnabled();

    await userEvent.click(within(grid).getByRole("button", { name: "Fox" }));
    expect(within(grid).getByRole("button", { name: "Plague doctor" })).toHaveAttribute("aria-pressed", "false");
  });

  it("has a pixel icon in public/icons for every character icon id, and no others (docs/ux/design-system.md)", () => {
    const dir = path.resolve(import.meta.dirname, "../public/icons"); // docs/ux/design-system.md
    expect(readdirSync(dir).filter((f) => f.startsWith("character-")).sort()).toEqual(ICON_IDS.map((id) => `character-${id}.png`).sort());
  });

  it("labels icons in plain words", () => {
    expect(iconLabel("plague-doctor")).toBe("Plague doctor");
    expect(iconLabel("fox")).toBe("Fox");
  });
});

describe("AC-5: Start farming", () => {
  it("saves the name and icon, then opens the game", async () => {
    const fetchMock = fakeServer({ character: null, names: ["CozyOtter7"] });
    render(<App />);
    await screen.findByDisplayValue("CozyOtter7");
    await userEvent.click(screen.getByRole("button", { name: "Frog" }));
    await userEvent.click(startButton());
    expect(await screen.findByRole("list", { name: "Paths" })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/v1/me/character",
      expect.objectContaining({ method: "POST", body: JSON.stringify({ userName: "CozyOtter7", iconId: "frog" }) }),
    );
  });
});

describe("AC-7 (spec 047): a name someone else has", () => {
  it("says so, keeps the name and icon, and saves once the name changes", async () => {
    fakeServer({ character: null, names: ["CozyOtter7"], saveStatus: 409, takenSuggestion: "JollyRobin12" });
    render(<App />);
    await screen.findByDisplayValue("CozyOtter7");
    await userEvent.click(screen.getByRole("button", { name: "Frog" }));
    await userEvent.click(startButton());
    expect(await screen.findByRole("alert")).toHaveTextContent("That name is taken");
    expect(screen.getByLabelText("Your name")).toHaveValue("CozyOtter7");
    expect(screen.getByRole("button", { name: "Frog" })).toHaveAttribute("aria-pressed", "true");
    expect(startButton()).toBeDisabled();
    await userEvent.type(screen.getByLabelText("Your name"), "8");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    await userEvent.click(startButton());
    expect(await screen.findByRole("list", { name: "Paths" })).toBeInTheDocument();
  });
});

describe("failures go to the offline screen", () => {
  it("when no name can be fetched", async () => {
    fakeServer({ character: null, names: [], nameStatus: 503 });
    render(<App />);
    expect(await screen.findByText("Can't reach the farm")).toBeInTheDocument();
  });

  it("when saving fails for another reason", async () => {
    fakeServer({ character: null, names: ["CozyOtter7"], saveStatus: 500 });
    render(<App />);
    await screen.findByDisplayValue("CozyOtter7");
    await userEvent.click(screen.getByRole("button", { name: "Frog" }));
    await userEvent.click(startButton());
    expect(await screen.findByText("Can't reach the farm")).toBeInTheDocument();
  });
});

describe("AC-9: tap targets", () => {
  it("every button on the screen is at least 44 x 44 points", async () => {
    fakeServer({ character: null, names: ["CozyOtter7"] });
    render(<App />);
    await screen.findByDisplayValue("CozyOtter7");
    for (const b of screen.getAllByRole("button")) {
      expect(b.className, b.getAttribute("aria-label") ?? b.textContent ?? "").toContain("min-h-11");
      expect(b.className).toContain("min-w-11");
    }
  });
});

describe("api: character calls", () => {
  it("getCharacter and suggestName throw on server errors", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 500 })));
    await expect(getCharacter()).rejects.toThrow("Character check failed: 500");
    await expect(suggestName()).rejects.toThrow("Name suggestion failed: 500");
  });

  it("saveCharacter treats a 409 that is not name_taken as an error", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ error: { code: "already_exists", message: "Character already exists" } }, { status: 409 })));
    await expect(saveCharacter("CozyOtter7", "frog")).rejects.toThrow("Saving the character failed: 409");
  });

  it("saveCharacter gives the server's words for a refused name (spec 047)", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ error: { code: "name_taken", message: "That name is taken" } }, { status: 409 })));
    await expect(saveCharacter("CozyOtter7", "frog")).resolves.toEqual({ refused: "That name is taken" });
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ error: { code: "invalid_name", message: "3 to 20 characters" } }, { status: 400 })));
    await expect(saveCharacter("Jo", "frog")).resolves.toEqual({ refused: "3 to 20 characters" });
    vi.stubGlobal("fetch", vi.fn(async () => new Response("nope", { status: 400 })));
    await expect(saveCharacter("Jo", "frog")).rejects.toThrow("Saving the character failed: 400");
  });
});
