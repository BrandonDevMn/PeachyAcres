import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renameFarm, saveFarm } from "../src/api";
import CharacterScreen from "../src/components/CharacterScreen";
import FarmScreen from "../src/components/FarmScreen";
import { typedNameError } from "../src/components/NameField";
import { openName, pickPicture, typeName } from "./helpers/editCard";

// Covers docs/design/player.md (browser side). The server checks the same rules.

afterEach(() => vi.unstubAllGlobals());

const refuse = (code: string, message: string, status: number) => Response.json({ error: { code, message } }, { status });

function server(answers: Record<string, () => Response | Promise<Response>>) {
  const fetch = vi.fn(async (url: string, init?: RequestInit) => {
    const key = `${init?.method ?? "GET"} ${url}`;
    if (answers[key]) return answers[key]!();
    throw new Error(`unexpected ${key}`);
  });
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

describe("PLAYER-4, PLAYER-7: typing a name", () => {
  it("warns as you type; the hint asks for no real name; Save waits for a good name", async () => {
    server({});
    render(<CharacterScreen onDone={() => {}} onOffline={() => {}} />);
    const popup = await openName();
    const box = within(popup).getByLabelText("Your name");
    const save = within(popup).getByRole("button", { name: "Save" });
    expect(within(popup).getByText("Don't use your real name.")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument(); // an empty box isn't a mistake yet
    expect(save).toBeDisabled();
    for (const [typed, why] of [["Jo", "3 to 20 characters"], ["Jo!", "Letters, numbers, spaces, - and ' only"], ["Big Shit", "Please pick a different name"]] as const) {
      await userEvent.clear(box);
      await userEvent.type(box, typed);
      expect(screen.getByRole("alert")).toHaveTextContent(why);
      expect(box).toHaveAttribute("aria-invalid", "true");
      expect(save).toBeDisabled();
    }
    await userEvent.type(box, "{enter}");
    expect(popup).toBeInTheDocument(); // Enter saves nothing bad either
    await userEvent.clear(box);
    await userEvent.type(box, "Zoë the Brave");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(save).toBeEnabled();
    await userEvent.type(box, "{enter}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(screen.getByTestId("setup-card")).toHaveTextContent("Zoë the Brave");
  });

  it("the server's refusal shows in the player's words", async () => {
    server({ "POST /api/v1/me/character": () => refuse("invalid_name", "Please pick a different name", 400) });
    render(<CharacterScreen onDone={() => {}} onOffline={() => {}} />);
    await typeName("CozyOtter7");
    await pickPicture("Fox");
    await userEvent.click(screen.getByRole("button", { name: "Start farming" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Please pick a different name");
  });

  it("a broken suggestion counts as a bad name", () => {
    expect(typedNameError(undefined as unknown as string)).toBe("3 to 20 characters");
    expect(typedNameError("  Fine   Name  ")).toBeNull();
  });
});

describe("PLAYER-5: farm names", () => {
  it("setup: typed, and a taken one says so", async () => {
    const done = vi.fn();
    let first = true;
    server({
      "POST /api/v1/me/farm": () => {
        if (first) {
          first = false;
          return refuse("name_taken", "That name is taken", 409);
        }
        return Response.json({ farm: { name: "Cloud Nine", iconId: "cottage" } }, { status: 201 });
      },
    });
    render(<FarmScreen onDone={done} onOffline={() => {}} />);
    await typeName("Bramble Farm");
    await pickPicture("Cottage");
    await userEvent.click(screen.getByRole("button", { name: "Move in" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("That name is taken");
    expect(screen.getByRole("button", { name: "Move in" })).toBeDisabled();
    const box = within(screen.getByRole("dialog", { name: "Change your farm's name" })).getByLabelText("Your farm's name");
    await userEvent.clear(box);
    await userEvent.type(box, "Cloud Nine{enter}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await userEvent.click(screen.getByRole("button", { name: "Move in" }));
    await waitFor(() => expect(done).toHaveBeenCalled());
  });

  it("the calls", async () => {
    server({ "POST /api/v1/me/farm": () => refuse("invalid_name", "3 to 20 characters", 400) });
    await expect(saveFarm("Ab", "cottage")).resolves.toEqual({ refused: "3 to 20 characters" });
    server({ "PATCH /api/v1/me/farm": () => new Response("", { status: 404 }) });
    await expect(renameFarm("Nowhere")).rejects.toThrow("Renaming the farm failed: 404");
  });
});
