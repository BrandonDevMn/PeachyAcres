import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renameFarm, saveFarm } from "../src/api";
import CharacterScreen from "../src/components/CharacterScreen";
import FarmScreen from "../src/components/FarmScreen";
import { typedNameError } from "../src/components/NameField";
import ProfileScreen from "../src/components/ProfileScreen";

// Covers docs/specs/047-typed-names.md (browser side). The server checks the same rules.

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

describe("Typing a name", () => {
  it("warns as you type; the hint asks for no real name; Start waits for a good name", async () => {
    server({ "GET /api/v1/me/character/name-suggestion": () => Response.json({ userName: "CozyOtter7" }) });
    render(<CharacterScreen onDone={() => {}} onOffline={() => {}} />);
    const box = await screen.findByDisplayValue("CozyOtter7");
    expect(screen.getByText("Don't use your real name.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Fox" }));
    const start = screen.getByRole("button", { name: "Start farming" });
    expect(start).toBeEnabled();

    await userEvent.clear(box);
    await userEvent.type(box, "Jo");
    expect(screen.getByRole("alert")).toHaveTextContent("3 to 20 characters");
    expect(box).toHaveAttribute("aria-invalid", "true");
    expect(start).toBeDisabled();
    await userEvent.type(box, "!");
    expect(screen.getByRole("alert")).toHaveTextContent("Letters, numbers, spaces, - and ' only");
    await userEvent.clear(box);
    await userEvent.type(box, "Big Shit");
    expect(screen.getByRole("alert")).toHaveTextContent("Please pick a different name");
    await userEvent.clear(box);
    await userEvent.type(box, "Zoë the Brave");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(start).toBeEnabled();
  });

  it("the dice fills the box with a suggestion", async () => {
    const names = ["CozyOtter7", "MossyBadger817"];
    server({ "GET /api/v1/me/character/name-suggestion": () => Response.json({ userName: names.shift() }) });
    render(<CharacterScreen onDone={() => {}} onOffline={() => {}} />);
    await userEvent.type(await screen.findByDisplayValue("CozyOtter7"), " jr");
    await userEvent.click(screen.getByRole("button", { name: "Suggest a name" }));
    expect(await screen.findByDisplayValue("MossyBadger817")).toBeInTheDocument();
  });

  it("the server's refusal shows in the player's words", async () => {
    server({
      "GET /api/v1/me/character/name-suggestion": () => Response.json({ userName: "CozyOtter7" }),
      "POST /api/v1/me/character": () => refuse("invalid_name", "Please pick a different name", 400),
    });
    render(<CharacterScreen onDone={() => {}} onOffline={() => {}} />);
    await screen.findByDisplayValue("CozyOtter7");
    await userEvent.click(screen.getByRole("button", { name: "Fox" }));
    await userEvent.click(screen.getByRole("button", { name: "Start farming" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Please pick a different name");
  });

  it("a broken suggestion counts as a bad name", () => {
    expect(typedNameError(undefined as unknown as string)).toBe("3 to 20 characters");
    expect(typedNameError("  Fine   Name  ")).toBeNull();
  });
});

describe("Farm names", () => {
  it("setup: typed, and a taken one says so", async () => {
    const done = vi.fn();
    let first = true;
    server({
      "GET /api/v1/me/farm/name-suggestion": () => Response.json({ name: "Bramble Farm" }),
      "POST /api/v1/me/farm": () => {
        if (first) {
          first = false;
          return refuse("name_taken", "That name is taken", 409);
        }
        return Response.json({ farm: { name: "Cloud Nine", iconId: "cottage" } }, { status: 201 });
      },
    });
    render(<FarmScreen onDone={done} onOffline={() => {}} />);
    const box = await screen.findByDisplayValue("Bramble Farm");
    await userEvent.click(screen.getByRole("button", { name: /Cottage/ }));
    await userEvent.click(screen.getByRole("button", { name: "Move in" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("That name is taken");
    expect(screen.getByRole("button", { name: "Move in" })).toBeDisabled();
    await userEvent.clear(box);
    await userEvent.type(box, "Cloud Nine");
    await userEvent.click(screen.getByRole("button", { name: "Move in" }));
    await waitFor(() => expect(done).toHaveBeenCalled());
  });

  it("Profile: rename the farm", async () => {
    const onFarmSaved = vi.fn();
    const fetch = server({
      "PATCH /api/v1/me/farm": () => Response.json({ farm: { name: "Cloud Nine", iconId: "cottage" } }),
      "GET /api/v1/me/farm/name-suggestion": () => Response.json({ name: "Wren Hollow" }),
    });
    render(
      <ProfileScreen
        player={{ userName: "SunnyPeach42", iconId: "fox" }}
        farm={{ name: "Bramble Farm", iconId: "cottage" }}
        onSaved={() => {}}
        onFarmSaved={onFarmSaved}
        onOffline={() => {}}
      />,
    );
    const box = screen.getByLabelText("Your farm's name");
    expect(box).toHaveValue("Bramble Farm");
    const saveFarm = screen.getByRole("button", { name: "Save farm name" });
    expect(saveFarm).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "Suggest a farm name" }));
    expect(await screen.findByDisplayValue("Wren Hollow")).toBeInTheDocument();
    await userEvent.clear(box);
    await userEvent.type(box, "Cloud  Nine");
    await userEvent.click(saveFarm);
    expect(await screen.findByText("Farm name saved.")).toBeInTheDocument();
    expect(onFarmSaved).toHaveBeenCalledWith({ name: "Cloud Nine", iconId: "cottage" });
    expect(fetch).toHaveBeenCalledWith("/api/v1/me/farm", expect.objectContaining({ method: "PATCH", body: JSON.stringify({ name: "Cloud  Nine" }) }));
  });

  it("Profile: a taken farm name says so; no farm, no farm section", async () => {
    server({ "PATCH /api/v1/me/farm": () => refuse("name_taken", "That name is taken", 409) });
    const view = render(<ProfileScreen player={{ userName: "SunnyPeach42", iconId: "fox" }} farm={{ name: "Bramble Farm", iconId: "cottage" }} onSaved={() => {}} onOffline={() => {}} />);
    await userEvent.type(screen.getByLabelText("Your farm's name"), "s");
    await userEvent.click(screen.getByRole("button", { name: "Save farm name" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("That name is taken");
    view.unmount();
    render(<ProfileScreen player={{ userName: "SunnyPeach42", iconId: "fox" }} farm={null} onSaved={() => {}} onOffline={() => {}} />);
    expect(screen.queryByLabelText("Your farm's name")).not.toBeInTheDocument();
  });

  it("Profile: a failed rename goes offline", async () => {
    const offline = vi.fn();
    server({ "PATCH /api/v1/me/farm": () => new Response("", { status: 500 }) });
    render(<ProfileScreen player={{ userName: "SunnyPeach42", iconId: "fox" }} farm={{ name: "Bramble Farm", iconId: "cottage" }} onSaved={() => {}} onOffline={offline} />);
    await userEvent.type(screen.getByLabelText("Your farm's name"), "s");
    await userEvent.click(screen.getByRole("button", { name: "Save farm name" }));
    await waitFor(() => expect(offline).toHaveBeenCalled());
  });

  it("the calls", async () => {
    server({ "POST /api/v1/me/farm": () => refuse("invalid_name", "3 to 20 characters", 400) });
    await expect(saveFarm("Ab", "cottage")).resolves.toEqual({ refused: "3 to 20 characters" });
    server({ "PATCH /api/v1/me/farm": () => new Response("", { status: 404 }) });
    await expect(renameFarm("Nowhere")).rejects.toThrow("Renaming the farm failed: 404");
  });
});
