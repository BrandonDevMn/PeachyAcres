import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { updateCharacter } from "../src/api";
import App from "../src/App";
import { openName, openPicture, pickPicture } from "./helpers/editCard";
import { openPlace } from "./helpers/nav";

// Covers docs/design/account.md (browser side). The server's checks are in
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
          { error: { code: "name_taken", message: "That name is taken", suggestion: server.takenSuggestion } },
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
const card = () => screen.getByTestId("character-card");

async function onYourPage(server: Server) {
  const fetchMock = fakeServer(server);
  render(<App />);
  await screen.findByRole("heading", { name: "Welcome" });
  await openPlace("Profile");
  return fetchMock;
}

const inProfile = onYourPage;

const ME = () => ({ character: { userName: "SunnyPeach42", iconId: "fox" }, names: ["MossyBadger817", "TidyTulip5"] });

describe("BAG-6, BAG-7, ACCOUNT-6: Profile", () => {
  it("the card has the picture and the name, each with a pencil; the long grid and Save changes are gone", async () => {
    await onYourPage(ME());
    expect(within(bar()).getByRole("heading", { name: "Profile" })).toBeInTheDocument();
    expect(card()).toHaveTextContent("SunnyPeach42");
    expect(card().querySelector("img")).toHaveAttribute("src", "/icons/character-fox.png");
    expect(within(card()).getAllByTestId("edit-pencil")).toHaveLength(2);
    expect(screen.queryByLabelText("Your name")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Save changes" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Ghost" })).not.toBeInTheDocument();
  });

  it("PLAYER-16: the picture's popup starts on yours, and Save waits for another", async () => {
    await inProfile(ME());
    const popup = await openPicture("Change your picture");
    expect(within(popup).getByRole("button", { name: "Fox" })).toHaveAttribute("aria-pressed", "true");
    const save = within(popup).getByRole("button", { name: "Save" });
    expect(save).toBeDisabled();
    await userEvent.click(within(popup).getByRole("button", { name: "Ghost" }));
    expect(save).toBeEnabled();
    await userEvent.click(within(popup).getByRole("button", { name: "Fox" }));
    expect(save).toBeDisabled();
  });
});

describe("ACCOUNT-7: saving", () => {
  it("each popup saves only its own change, says Saved., and the card follows", async () => {
    const fetchMock = await inProfile(ME());
    const sent = () => fetchMock.mock.calls.filter(([, init]) => init?.method === "PATCH").map(([, init]) => JSON.parse(String(init!.body)));
    await pickPicture("Frog", "Change your picture");
    expect(await screen.findByRole("status")).toHaveTextContent("Saved.");
    expect(card().querySelector("img")).toHaveAttribute("src", "/icons/character-frog.png");
    const popup = await openName("Change your name");
    expect(within(popup).getByLabelText("Your name")).toHaveValue("SunnyPeach42");
    expect(within(popup).getByRole("button", { name: "Save" })).toBeDisabled();
    await userEvent.click(within(popup).getByRole("button", { name: "Suggest a name" }));
    await screen.findByDisplayValue("MossyBadger817");
    await userEvent.click(within(popup).getByRole("button", { name: "Save" }));
    await waitFor(() => expect(card()).toHaveTextContent("MossyBadger817"));
    expect(sent()).toEqual([{ userName: "SunnyPeach42", iconId: "frog" }, { userName: "MossyBadger817", iconId: "frog" }]);
  });

  it("Cancel, Escape and a tap outside save nothing", async () => {
    const fetchMock = await inProfile(ME());
    const close = [
      async () => userEvent.click(screen.getByRole("button", { name: "Cancel" })),
      async () => userEvent.keyboard("{Escape}"),
      async () => userEvent.click(screen.getByTestId("dialog-backdrop")),
    ];
    for (const shut of close) {
      const popup = await openName("Change your name");
      await userEvent.type(within(popup).getByLabelText("Your name"), "9");
      await shut();
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    }
    expect(card()).toHaveTextContent("SunnyPeach42");
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === "PATCH")).toBe(false);
  });
});

describe("ACCOUNT-8, PLAYER-5: a name someone else has", () => {
  it("says so in the popup, which stays open; Save waits until it changes", async () => {
    await inProfile({ ...ME(), patchStatus: 409, takenSuggestion: "JollyRobin12" });
    const popup = await openName("Change your name");
    const box = within(popup).getByLabelText("Your name");
    const save = within(popup).getByRole("button", { name: "Save" });
    await userEvent.type(box, "s");
    await userEvent.click(save);
    expect(await screen.findByRole("alert")).toHaveTextContent("That name is taken");
    expect(box).toHaveValue("SunnyPeach42s");
    expect(save).toBeDisabled();
    expect(card()).toHaveTextContent("SunnyPeach42");
    await userEvent.type(box, "9");
    expect(save).toBeEnabled();
  });

  it("other failures go to the offline screen", async () => {
    await inProfile({ ...ME(), patchStatus: 500 });
    const popup = await openPicture("Change your picture");
    await userEvent.click(within(popup).getByRole("button", { name: "Ghost" }));
    await userEvent.click(within(popup).getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Can't reach the farm")).toBeInTheDocument();
  });
});

describe("FE-11: tap targets", () => {
  it("every button is at least 44 x 44 points", async () => {
    await inProfile(ME());
    await openName("Change your name");
    for (const b of screen.getAllByRole("button")) {
      expect(b.className, b.getAttribute("aria-label") ?? b.textContent ?? "").toContain("min-h-11");
    }
  });

  it("updateCharacter treats a 409 that is not name_taken as an error", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ error: { code: "x", message: "x" } }, { status: 409 })));
    await expect(updateCharacter("SunnyPeach42", "fox")).rejects.toThrow("Saving your profile failed: 409");
  });
});
