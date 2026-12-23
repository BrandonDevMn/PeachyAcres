import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { readdirSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FARM_ICONS } from "@shared/farm-icons";
import { getFarm, saveFarm, suggestFarmName } from "../src/api";
import App from "../src/App";
import { openName, openPicture, pickPicture, typeName } from "./helpers/editCard";

// Covers docs/design/player.md (browser side).
// Name rules and server checks are in backend/tests/game/farm.test.ts and routes/farm-setup.test.ts.

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));

interface Server {
  character: object | null;
  farm: object | null;
  names: string[];
  saveStatus?: number;
  nameStatus?: number;
}

function fakeServer(server: Server) {
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    if (url === "/api/v1/me") return Response.json({ signedIn: true });
    if (url === "/api/v1/health") return Response.json({ ok: true, db: true });
    if (url === "/api/v1/me/character" && init?.method === "POST") {
      server.character = JSON.parse(String(init.body)) as object;
      return Response.json({ character: server.character });
    }
    if (url === "/api/v1/me/character") return Response.json({ character: server.character });
    if (url === "/api/v1/me/character/name-suggestion") return Response.json({ userName: "CozyOtter7" });
    if (url === "/api/v1/me/farm/name-suggestion") {
      if (server.nameStatus) return new Response("", { status: server.nameStatus });
      return Response.json({ name: server.names.shift() });
    }
    if (url === "/api/v1/me/farm" && init?.method === "POST") {
      if (server.saveStatus) return new Response("", { status: server.saveStatus });
      server.farm = JSON.parse(String(init.body)) as object;
      return Response.json({ farm: server.farm });
    }
    if (url === "/api/v1/me/farm") return Response.json({ farm: server.farm });
    throw new Error(`unexpected ${url}`);
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => vi.unstubAllGlobals());

const CHARACTER = { userName: "SunnyPeach42", iconId: "fox" };
const moveIn = () => screen.getByRole("button", { name: "Move in" });

describe("PLAYER-1: who sees the farm screen", () => {
  it("a farm with a character but no setup, instead of the game", async () => {
    fakeServer({ character: CHARACTER, farm: null, names: ["Bramble Farm"] });
    render(<App />);
    expect(await screen.findByRole("heading", { name: "Choose your farm" })).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Paths" })).not.toBeInTheDocument();
  });

  it("not a farm without a character: the character screen comes first", async () => {
    fakeServer({ character: null, farm: null, names: [] });
    render(<App />);
    expect(await screen.findByRole("heading", { name: "Create your character" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Choose your farm" })).not.toBeInTheDocument();
  });

  it("not a farm that is set up", async () => {
    fakeServer({ character: CHARACTER, farm: { name: "Oak Acres", iconId: "cottage" }, names: [] });
    render(<App />);
    expect(await screen.findByRole("list", { name: "Todos" })).toBeInTheDocument();
  });

  it("follows straight on from creating the character", async () => {
    fakeServer({ character: null, farm: null, names: ["Bramble Farm"] });
    render(<App />);
    await typeName("CozyOtter7");
    await pickPicture("Fox");
    await userEvent.click(screen.getByRole("button", { name: "Start farming" }));
    expect(await screen.findByRole("heading", { name: "Choose your farm" })).toBeInTheDocument();
  });
});

describe("PLAYER-6: New name", () => {
  it("shows the server's name and another on each tap", async () => {
    fakeServer({ character: CHARACTER, farm: null, names: ["Bramble Farm", "Juniper Ranch"] });
    render(<App />);
    await openName();
    await userEvent.click(screen.getByRole("button", { name: "Suggest a farm name" }));
    expect(await screen.findByDisplayValue("Bramble Farm")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Suggest a farm name" }));
    expect(await screen.findByDisplayValue("Juniper Ranch")).toBeInTheDocument();
  });
});

describe("PLAYER-2: farm pictures", () => {
  it("shows the 4 with their names, and Move in waits for a picture and a name", async () => {
    fakeServer({ character: CHARACTER, farm: null, names: [] });
    render(<App />);
    const popup = await openPicture();
    const buttons = within(within(popup).getByRole("list", { name: "Pictures" })).getAllByRole("button");
    expect(buttons.map((b) => b.textContent)).toEqual(["Cottage", "Tech dome", "Swamp hut", "Desert oasis"]);
    await userEvent.click(within(popup).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await pickPicture("Swamp hut");
    expect(moveIn()).toBeDisabled();
    await typeName("Bramble Farm");
    expect(moveIn()).toBeEnabled();
  });

  it("has a pixel icon in public/icons for every farm icon, and no others (docs/ux/design-system.md)", () => {
    const dir = path.resolve(import.meta.dirname, "../public/icons"); // docs/ux/design-system.md
    expect(readdirSync(dir).filter((f) => f.startsWith("farm-")).sort()).toEqual(FARM_ICONS.map(({ id }) => `farm-${id}.png`).sort());
  });
});

describe("PLAYER-2: Move in", () => {
  it("saves the name and picture, then opens the game", async () => {
    const fetchMock = fakeServer({ character: CHARACTER, farm: null, names: ["Bramble Farm"] });
    render(<App />);
    await typeName("Bramble Farm");
    await pickPicture("Desert oasis");
    await userEvent.click(moveIn());
    expect(await screen.findByRole("list", { name: "Todos" })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/v1/me/farm",
      expect.objectContaining({ method: "POST", body: JSON.stringify({ name: "Bramble Farm", iconId: "desert-oasis" }) }),
    );
  });
});

describe("failures go to the offline screen", () => {
  it("when no name can be fetched", async () => {
    fakeServer({ character: CHARACTER, farm: null, names: [], nameStatus: 500 });
    render(<App />);
    await userEvent.click(within(await openName()).getByRole("button", { name: "Suggest a farm name" }));
    expect(await screen.findByText("Can't reach the farm")).toBeInTheDocument();
  });

  it("when saving fails", async () => {
    fakeServer({ character: CHARACTER, farm: null, names: ["Bramble Farm"], saveStatus: 409 });
    render(<App />);
    await typeName("Bramble Farm");
    await pickPicture("Cottage");
    await userEvent.click(moveIn());
    expect(await screen.findByText("Can't reach the farm")).toBeInTheDocument();
  });
});

describe("FE-11: tap targets", () => {
  it("every button is at least 44 x 44 points", async () => {
    fakeServer({ character: CHARACTER, farm: null, names: ["Bramble Farm"] });
    render(<App />);
    await openPicture();
    for (const b of screen.getAllByRole("button")) {
      expect(b.className, b.textContent ?? "").toContain("min-h-11");
      expect(b.className).toContain("min-w-11");
    }
  });
});

describe("api: farm calls", () => {
  it("throw on server errors", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 500 })));
    await expect(getFarm()).rejects.toThrow("Farm check failed: 500");
    await expect(suggestFarmName()).rejects.toThrow("Farm name failed: 500");
    await expect(saveFarm("Bramble Farm", "cottage")).rejects.toThrow("Saving the farm failed: 500");
  });
});
