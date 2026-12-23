import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { readdirSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ICON_IDS } from "@shared/icons";
import { getCharacter, saveCharacter, suggestName } from "../src/api";
import App from "../src/App";
import { iconLabel } from "../src/components/CharacterScreen";
import { openName, openPicture, pickPicture, typeName } from "./helpers/editCard";

// Covers docs/design/player.md (browser side).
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

describe("PLAYER-1: who sees the character screen", () => {
  it("a signed-in farm without a character, instead of the game", async () => {
    fakeServer({ character: null, names: ["CozyOtter7"] });
    render(<App />);
    expect(await screen.findByRole("heading", { name: "Create your character" })).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Paths" })).not.toBeInTheDocument();
  });

  it("not a farm that already has one", async () => {
    fakeServer({ character: { userName: "SunnyPeach42", iconId: "fox" }, names: [] });
    render(<App />);
    expect(await screen.findByRole("list", { name: "Todos" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Create your character" })).not.toBeInTheDocument();
  });
});

describe("PLAYER-6: the dice suggests a name into the text box", () => {
  it("shows a suggestion, and a new one on each tap", async () => {
    fakeServer({ character: null, names: ["CozyOtter7", "MossyBadger817"] });
    render(<App />);
    const popup = await openName();
    for (const name of ["CozyOtter7", "MossyBadger817"]) {
      await userEvent.click(within(popup).getByRole("button", { name: "Suggest a name" }));
      expect(await screen.findByDisplayValue(name)).toBeInTheDocument();
    }
  });
});

describe("PLAYER-2: icons", () => {
  it("PLAYER-16: an empty card at first; Start farming waits for both a picture and a name", async () => {
    fakeServer({ character: null, names: [] });
    render(<App />);
    const card = await screen.findByTestId("setup-card");
    expect(card).toHaveTextContent(/Choose a picture.*Choose a name/);
    expect(within(card).getAllByTestId("edit-pencil")).toHaveLength(2);
    expect(startButton()).toBeDisabled();
    const popup = await openPicture();
    const icons = within(within(popup).getByRole("list", { name: "Pictures" })).getAllByRole("button");
    expect(icons).toHaveLength(21);
    for (const b of icons) expect(b).toHaveAttribute("aria-pressed", "false");
    const save = within(popup).getByRole("button", { name: "Save" });
    expect(save).toBeDisabled();
    const doctor = within(popup).getByRole("button", { name: "Plague doctor" });
    await userEvent.click(doctor);
    expect(doctor).toHaveAttribute("aria-pressed", "true");
    expect(doctor.className).toContain("ring-4");
    await userEvent.click(save);
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(card.querySelector("img")).toHaveAttribute("src", "/icons/character-plague-doctor.png");
    expect(startButton()).toBeDisabled();
    await typeName("CozyOtter7");
    expect(card).toHaveTextContent("CozyOtter7");
    expect(startButton()).toBeEnabled();
  });

  it("PLAYER-16: Cancel changes nothing, and both can be changed again before the end", async () => {
    fakeServer({ character: null, names: [] });
    render(<App />);
    await pickPicture("Fox");
    const popup = await openPicture("Change your picture");
    await userEvent.click(within(popup).getByRole("button", { name: "Ghost" }));
    await userEvent.click(within(popup).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(screen.getByTestId("setup-card").querySelector("img")).toHaveAttribute("src", "/icons/character-fox.png");
    await pickPicture("Frog", "Change your picture");
    expect(screen.getByTestId("setup-card").querySelector("img")).toHaveAttribute("src", "/icons/character-frog.png");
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

describe("PLAYER-2: Start farming", () => {
  it("saves the name and icon, then opens the game", async () => {
    const fetchMock = fakeServer({ character: null, names: ["CozyOtter7"] });
    render(<App />);
    await typeName("CozyOtter7");
    await pickPicture("Frog");
    await userEvent.click(startButton());
    expect(await screen.findByRole("list", { name: "Todos" })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/v1/me/character",
      expect.objectContaining({ method: "POST", body: JSON.stringify({ userName: "CozyOtter7", iconId: "frog" }) }),
    );
  });
});

describe("PLAYER-5: a name someone else has", () => {
  it("says so, keeps the name and icon, and saves once the name changes", async () => {
    fakeServer({ character: null, names: ["CozyOtter7"], saveStatus: 409, takenSuggestion: "JollyRobin12" });
    render(<App />);
    await typeName("CozyOtter7");
    await pickPicture("Frog");
    await userEvent.click(startButton());
    expect(await screen.findByRole("alert")).toHaveTextContent("That name is taken");
    const popup = screen.getByRole("dialog", { name: "Change your name" });
    expect(within(popup).getByLabelText("Your name")).toHaveValue("CozyOtter7");
    expect(within(popup).getByText("Tap the dice for a free one.")).toBeInTheDocument();
    // Closing it leaves the words on the page, and the button off until the name changes.
    await userEvent.click(within(popup).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(screen.getByRole("alert")).toHaveTextContent("That name is taken");
    expect(startButton()).toBeDisabled();
    await typeName("CozyOtter78", "Change your name");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getByTestId("setup-card").querySelector("img")).toHaveAttribute("src", "/icons/character-frog.png");
    await userEvent.click(startButton());
    expect(await screen.findByRole("list", { name: "Todos" })).toBeInTheDocument();
  });
});

describe("failures go to the offline screen", () => {
  it("when no name can be fetched", async () => {
    fakeServer({ character: null, names: [], nameStatus: 503 });
    render(<App />);
    await userEvent.click(within(await openName()).getByRole("button", { name: "Suggest a name" }));
    expect(await screen.findByText("Can't reach the farm")).toBeInTheDocument();
  });

  it("when saving fails for another reason", async () => {
    fakeServer({ character: null, names: ["CozyOtter7"], saveStatus: 500 });
    render(<App />);
    await typeName("CozyOtter7");
    await pickPicture("Frog");
    await userEvent.click(startButton());
    expect(await screen.findByText("Can't reach the farm")).toBeInTheDocument();
  });
});

describe("FE-11: tap targets", () => {
  it("every button on the screen is at least 44 x 44 points", async () => {
    fakeServer({ character: null, names: ["CozyOtter7"] });
    render(<App />);
    await openPicture();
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

  it("saveCharacter gives the server's words for a refused name (docs/design/player.md)", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ error: { code: "name_taken", message: "That name is taken" } }, { status: 409 })));
    await expect(saveCharacter("CozyOtter7", "frog")).resolves.toEqual({ refused: "That name is taken" });
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ error: { code: "invalid_name", message: "3 to 20 characters" } }, { status: 400 })));
    await expect(saveCharacter("Jo", "frog")).resolves.toEqual({ refused: "3 to 20 characters" });
    vi.stubGlobal("fetch", vi.fn(async () => new Response("nope", { status: 400 })));
    await expect(saveCharacter("Jo", "frog")).rejects.toThrow("Saving the character failed: 400");
  });
});
