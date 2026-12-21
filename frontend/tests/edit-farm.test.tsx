import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "../src/App";
import FarmEditSheet from "../src/components/FarmEditSheet";
import ProfileScreen from "../src/components/ProfileScreen";
import { plotsOf } from "./helpers/fakePlots";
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
    if (url === "/api/v1/me/barns") return Response.json({ barns: [], nextCost: { "oak-wood": 100, stone: 100, gold: 100 } });
    if (url === "/api/v1/me/mail") return Response.json({ letters: [] });
    if (url === "/api/v1/me/battle") return Response.json({ battle: null });
    throw new Error(`unexpected ${url}`);
  });
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

describe("PLAYER-8: edit your farm from the Farm page", () => {
  it("the banner has a pencil and opens the editor; Save changes the name and picture everywhere", async () => {
    const fetch = server();
    render(<App />);
    await screen.findByRole("heading", { name: "Welcome" });
    await openPlace("Farm");
    const banner = screen.getByRole("button", { name: "Edit your farm" });
    expect(within(banner).getByTestId("edit-pencil")).toBeInTheDocument();
    await userEvent.click(banner);

    const sheet = screen.getByRole("dialog", { name: "Edit your farm" });
    expect(within(sheet).getByLabelText("Your farm's name")).toHaveValue("Bramble Farm");
    expect(within(sheet).getByRole("button", { name: "Cottage" })).toHaveAttribute("aria-pressed", "true");
    expect(within(sheet).getByRole("button", { name: "Save" })).toBeDisabled();
    await userEvent.clear(within(sheet).getByLabelText("Your farm's name"));
    await userEvent.type(within(sheet).getByLabelText("Your farm's name"), "Cloud Nine");
    await userEvent.click(within(sheet).getByRole("button", { name: "Swamp hut" }));
    await userEvent.click(within(sheet).getByRole("button", { name: "Save" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(fetch).toHaveBeenCalledWith("/api/v1/me/farm", expect.objectContaining({ method: "PATCH", body: JSON.stringify({ name: "Cloud Nine", iconId: "swamp-hut" }) }));
    expect(within(screen.getByRole("banner")).getByRole("heading", { name: "Cloud Nine" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Open places" }));
    const farmTile = within(screen.getByRole("dialog", { name: "Places" })).getByRole("button", { name: "Farm" });
    expect(farmTile.querySelector("img")?.getAttribute("src")).toBe("/icons/farm-swamp-hut.png");
  });

  it("Cancel changes nothing; the dice fills a suggestion", async () => {
    const fetch = server();
    const saved = vi.fn();
    const closed = vi.fn();
    render(<FarmEditSheet farm={FARM} onSaved={saved} onClosed={closed} onOffline={() => {}} />);
    await userEvent.click(screen.getByRole("button", { name: "Suggest a farm name" }));
    expect(await screen.findByDisplayValue("Wren Hollow")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(closed).toHaveBeenCalled());
    expect(saved).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalledWith("/api/v1/me/farm", expect.objectContaining({ method: "PATCH" }));
  });

  it("a taken name says so; a failure goes offline", async () => {
    server(() => Response.json({ error: { code: "name_taken", message: "That name is taken" } }, { status: 409 }));
    const first = render(<FarmEditSheet farm={FARM} onSaved={() => {}} onClosed={() => {}} onOffline={() => {}} />);
    await userEvent.type(first.getByLabelText("Your farm's name"), "s");
    await userEvent.click(first.getByRole("button", { name: "Save" }));
    expect(await first.findByRole("alert")).toHaveTextContent("That name is taken");
    expect(first.getByRole("button", { name: "Save" })).toBeDisabled();
    first.unmount();

    const offline = vi.fn();
    server(() => new Response("", { status: 500 }));
    render(<FarmEditSheet farm={FARM} onSaved={() => {}} onClosed={() => {}} onOffline={offline} />);
    await userEvent.type(screen.getByLabelText("Your farm's name"), "s");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(offline).toHaveBeenCalled());
  });

  it("a failed suggestion goes offline", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 500 })));
    const offline = vi.fn();
    render(<FarmEditSheet farm={FARM} onSaved={() => {}} onClosed={() => {}} onOffline={offline} />);
    await userEvent.click(screen.getByRole("button", { name: "Suggest a farm name" }));
    await waitFor(() => expect(offline).toHaveBeenCalled());
  });

  it("Profile no longer has the farm's name", () => {
    render(<ProfileScreen player={{ userName: "SunnyPeach42", iconId: "fox" }} onSaved={() => {}} onOffline={() => {}} />);
    expect(screen.queryByLabelText("Your farm's name")).not.toBeInTheDocument();
  });
});
