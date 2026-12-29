import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "../src/App";
import { FarmCard } from "../src/components/ProfileCards";
import { plotsOf } from "./helpers/fakePlots";
import { openName, pickPicture, typeName } from "./helpers/editCard";
import { openPlace } from "./helpers/nav";

// Covers docs/design/player.md.

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));
afterEach(() => vi.unstubAllGlobals());

const FARM = { name: "Bramble Farm", iconId: "cottage" };

function server(patch: () => Response | Promise<Response> = () => Response.json({ farm: { name: "Cloud Nine", iconId: "swamp-hut" } })) {
  const fetch = vi.fn(async (url: string, init?: RequestInit) => {
    if (url === "/api/v1/me") return Response.json({ signedIn: true });
    if (url === "/api/v1/me/character") return Response.json({ character: { userName: "SunnyPeach42", iconId: "fox", date: { dayCount: 0, year: 1, month: "sprong", day: 1 } } });
    if (url === "/api/v1/me/farm" && init?.method === "PATCH") return patch();
    if (url === "/api/v1/me/farm") return Response.json({ farm: FARM });
    if (url === "/api/v1/me/farm/name-suggestion") return Response.json({ name: "Wren Hollow" });
    if (url === "/api/v1/health") return Response.json({ ok: true, db: true });
    if (url === "/api/v1/me/inventory") return Response.json({ items: [] });
    if (url === "/api/v1/me/plots") return Response.json(plotsOf([]));
    if (url === "/api/v1/me/barns") return Response.json({ barns: [], nextCost: { "wood-planks": 100, stone: 100, gold: 100 } });
    if (url === "/api/v1/me/mail") return Response.json({ letters: [] });
    if (url === "/api/v1/me/battle") return Response.json({ battle: null });
    throw new Error(`unexpected ${url}`);
  });
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

describe("PLAYER-8, FARMUI-8: your farm's card on the Farm page", () => {
  it("its two pencils change the picture and the name everywhere", async () => {
    let farm = FARM;
    const fetch = server(() => Response.json({ farm }));
    render(<App />);
    await screen.findByRole("heading", { name: "Todos" });
    await openPlace("Farm");
    expect(screen.queryByText("Edit farm")).not.toBeInTheDocument();
    expect(within(screen.getByTestId("farm-card")).getAllByTestId("edit-pencil")).toHaveLength(2);
    farm = { name: "Bramble Farm", iconId: "swamp-hut" };
    await pickPicture("Swamp hut", "Change your farm's picture");
    expect(await screen.findByRole("status")).toHaveTextContent("Saved.");
    farm = { name: "Cloud Nine", iconId: "swamp-hut" };
    await typeName("Cloud Nine", "Change your farm's name");
    const sent = fetch.mock.calls.filter(([, init]) => init?.method === "PATCH").map(([, init]) => JSON.parse(String(init!.body)));
    expect(sent).toEqual([{ name: "Bramble Farm", iconId: "swamp-hut" }, { name: "Cloud Nine", iconId: "swamp-hut" }]);
    expect(within(screen.getByRole("banner")).getByRole("heading", { name: "Cloud Nine" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Open The Crossroads" }));
    const farmTile = within(screen.getByRole("dialog", { name: "The Crossroads" })).getAllByRole("button", { name: "Farm" }).at(-1)!;
    expect(farmTile.querySelector("img")?.getAttribute("src")).toBe("/icons/farm-swamp-hut.png");
  });

  it("the dice fills a suggestion; a taken name says so; a failure goes offline", async () => {
    const offline = vi.fn();
    let answer = () => Response.json({ error: { code: "name_taken", message: "That name is taken" } }, { status: 409 });
    server(() => answer());
    render(<FarmCard farm={FARM} onSaved={() => {}} onOffline={offline} />);
    const popup = await openName("Change your farm's name");
    await userEvent.click(within(popup).getByRole("button", { name: "Suggest a farm name" }));
    expect(await screen.findByDisplayValue("Wren Hollow")).toBeInTheDocument();
    await userEvent.click(within(popup).getByRole("button", { name: "Save" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("That name is taken");
    answer = () => new Response("", { status: 500 });
    await userEvent.type(within(popup).getByLabelText("Your farm's name"), "s");
    await userEvent.click(within(popup).getByRole("button", { name: "Save" }));
    await waitFor(() => expect(offline).toHaveBeenCalled());
  });

  it("a failed suggestion goes offline", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 500 })));
    const offline = vi.fn();
    render(<FarmCard farm={FARM} onSaved={() => {}} onOffline={offline} />);
    await userEvent.click(within(await openName("Change your farm's name")).getByRole("button", { name: "Suggest a farm name" }));
    await waitFor(() => expect(offline).toHaveBeenCalled());
  });
});
