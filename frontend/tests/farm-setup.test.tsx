import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { readdirSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FARM_ICONS } from "@shared/farm-icons";
import { getFarm, saveFarm, suggestFarmName } from "../src/api";
import App from "../src/App";

// Covers docs/specs/004-farm-setup.md, AC-1 and AC-3 to AC-5 and AC-7 (browser side).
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

describe("AC-1: who sees the farm screen", () => {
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
    expect(await screen.findByRole("list", { name: "Paths" })).toBeInTheDocument();
  });

  it("follows straight on from creating the character", async () => {
    fakeServer({ character: null, farm: null, names: ["Bramble Farm"] });
    render(<App />);
    await screen.findByDisplayValue("CozyOtter7");
    await userEvent.click(screen.getByRole("button", { name: "Fox" }));
    await userEvent.click(screen.getByRole("button", { name: "Start farming" }));
    expect(await screen.findByRole("heading", { name: "Choose your farm" })).toBeInTheDocument();
  });
});

describe("AC-3: New name", () => {
  it("shows the server's name and another on each tap", async () => {
    fakeServer({ character: CHARACTER, farm: null, names: ["Bramble Farm", "Juniper Ranch"] });
    render(<App />);
    expect(await screen.findByDisplayValue("Bramble Farm")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Suggest a farm name" }));
    expect(await screen.findByDisplayValue("Juniper Ranch")).toBeInTheDocument();
  });
});

describe("AC-4: farm pictures", () => {
  it("shows the 4 with their names, and Move in waits for a pick", async () => {
    fakeServer({ character: CHARACTER, farm: null, names: ["Bramble Farm"] });
    render(<App />);
    await screen.findByDisplayValue("Bramble Farm");
    const grid = screen.getByRole("list", { name: "Pick your farm" });
    const buttons = within(grid).getAllByRole("button");
    expect(buttons.map((b) => b.textContent)).toEqual(["Cottage", "Tech dome", "Swamp hut", "Desert oasis"]);
    expect(moveIn()).toBeDisabled();
    await userEvent.click(within(grid).getByRole("button", { name: "Swamp hut" }));
    expect(within(grid).getByRole("button", { name: "Swamp hut" })).toHaveAttribute("aria-pressed", "true");
    expect(within(grid).getByRole("button", { name: "Swamp hut" }).className).toContain("ring-4");
    expect(within(grid).getByRole("button", { name: "Cottage" })).toHaveAttribute("aria-pressed", "false");
    expect(moveIn()).toBeEnabled();
  });

  it("has a pixel icon in public/icons for every farm icon, and no others (docs/ux/design-system.md)", () => {
    const dir = path.resolve(import.meta.dirname, "../public/icons"); // docs/ux/design-system.md
    expect(readdirSync(dir).filter((f) => f.startsWith("farm-")).sort()).toEqual(FARM_ICONS.map(({ id }) => `farm-${id}.png`).sort());
  });
});

describe("AC-5: Move in", () => {
  it("saves the name and picture, then opens the game", async () => {
    const fetchMock = fakeServer({ character: CHARACTER, farm: null, names: ["Bramble Farm"] });
    render(<App />);
    await screen.findByDisplayValue("Bramble Farm");
    await userEvent.click(screen.getByRole("button", { name: "Desert oasis" }));
    await userEvent.click(moveIn());
    expect(await screen.findByRole("list", { name: "Paths" })).toBeInTheDocument();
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
    expect(await screen.findByText("Can't reach the farm")).toBeInTheDocument();
  });

  it("when saving fails", async () => {
    fakeServer({ character: CHARACTER, farm: null, names: ["Bramble Farm"], saveStatus: 409 });
    render(<App />);
    await screen.findByDisplayValue("Bramble Farm");
    await userEvent.click(screen.getByRole("button", { name: "Cottage" }));
    await userEvent.click(moveIn());
    expect(await screen.findByText("Can't reach the farm")).toBeInTheDocument();
  });
});

describe("AC-7: tap targets", () => {
  it("every button is at least 44 x 44 points", async () => {
    fakeServer({ character: CHARACTER, farm: null, names: ["Bramble Farm"] });
    render(<App />);
    await screen.findByDisplayValue("Bramble Farm");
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
