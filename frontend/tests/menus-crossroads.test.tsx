import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "../src/App";
import AppShell from "../src/components/AppShell";

// Covers docs/specs/005-menus-crossroads.md, AC-1 to AC-6.

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));

const CHARACTER = { userName: "SunnyPeach42", iconId: "plague-doctor" };

function fakeServer(opts: { db?: boolean; character?: object | null; farm?: object | null; signedIn?: boolean } = {}) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      if (url === "/api/v1/me") {
        return opts.signedIn === false ? Response.json({ error: "Not signed in" }, { status: 401 }) : Response.json({ signedIn: true });
      }
      if (url === "/api/v1/me/character") return Response.json({ character: opts.character === undefined ? CHARACTER : opts.character });
      if (url === "/api/v1/me/character/name-suggestion") return Response.json({ userName: "CozyOtter7" });
      if (url === "/api/v1/me/farm") {
        return Response.json({ farm: opts.farm === undefined ? { name: "Bramble Farm", iconId: "cottage" } : opts.farm });
      }
      if (url === "/api/v1/me/farm/name-suggestion") return Response.json({ name: "Juniper Ranch" });
      if (url === "/api/v1/health") return Response.json({ ok: true, db: opts.db ?? true });
      throw new Error(`unexpected ${url}`);
    }),
  );
}

afterEach(() => vi.unstubAllGlobals());

describe("AC-1: the Crossroads after setup", () => {
  it("shows Coming soon where the placeholder used to be", async () => {
    fakeServer();
    render(<App />);
    expect(await screen.findByRole("list", { name: "Paths" })).toBeInTheDocument();
    expect(screen.queryByText("The farm is open!")).not.toBeInTheDocument();
  });
});

describe("AC-2: the menu top bar (spec 031's HUD replaced it)", () => {
  it("DS-3: the place's name in the rounded font, the info button, no version; your picture is the menu's You (spec 052)", async () => {
    fakeServer();
    render(<App />);
    await screen.findByRole("list", { name: "Paths" });
    const bar = screen.getByRole("banner");
    expect(within(bar).getByRole("heading", { name: "Crossroads" }).className).toContain("font-rounded");
    expect(within(bar).getByRole("button", { name: "About the Crossroads" })).toBeInTheDocument();
    expect(within(bar).queryByText("Peachy Acres")).not.toBeInTheDocument();
    expect(bar.textContent).not.toMatch(/v\d+\.\d{2}/);
    expect(within(bar).queryByRole("link")).not.toBeInTheDocument();
    await userEvent.click(within(bar).getByRole("button", { name: "Menu" }));
    expect(screen.getByRole("button", { name: "You" }).querySelector("img")?.getAttribute("src")).toBe("/icons/character-plague-doctor.png");
  });

  it("keeps a long menu name from pushing Gold off the screen", () => {
    render(
      <AppShell
        menu={{
          name: "A very long menu name indeed",
          info: { title: "Long", text: "Long.", label: "About it" },
          player: {},
          gold: 12345,
        }}
      >
        x
      </AppShell>,
    );
    const heading = within(screen.getByRole("banner")).getByRole("heading");
    expect(heading.className).toContain("truncate");
    expect(screen.getByTestId("hud-gold").className).toContain("shrink-0");
    expect(screen.getByTestId("hud-gold")).toHaveAccessibleName("12345 gold");
  });
});

describe("AC-4: screens before the menu keep the plain bar", () => {
  it.each([
    ["sign-in", { signedIn: false }, "Create my farm"],
    ["character creation", { character: null }, "CozyOtter7"],
    ["farm setup", { farm: null }, "Juniper Ranch"],
  ] as const)("%s", async (_name, opts, waitFor) => {
    fakeServer(opts);
    render(<App />);
    // Spec 047: a suggested name is in a text box.
    await (_name === "sign-in" ? screen.findByText(waitFor) : screen.findByDisplayValue(waitFor));
    const bar = screen.getByRole("banner");
    // Spec 035 rule 5: sign-in has the big wordmark instead of the small title.
    if (_name === "sign-in") expect(within(bar).queryByRole("heading")).not.toBeInTheDocument();
    else expect(within(bar).getByRole("heading", { name: "Peachy Acres" })).toBeInTheDocument();
    expect(within(bar).queryByRole("img")).not.toBeInTheDocument();
  });

  it("offline", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new TypeError("Failed to fetch"))));
    render(<App />);
    await screen.findByText("Can't reach the farm");
    expect(within(screen.getByRole("banner")).getByRole("heading", { name: "Peachy Acres" })).toBeInTheDocument();
  });
});

describe("AC-5: database down", () => {
  it("shows the closed message in the Crossroads", async () => {
    fakeServer({ db: false });
    render(<App />);
    expect(await screen.findByText("The farm is closed. Try again soon.")).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Paths" })).not.toBeInTheDocument();
    expect(within(screen.getByRole("banner")).getByRole("heading", { name: "Crossroads" })).toBeInTheDocument();
  });
});

describe("AC-6: no height readout", () => {
  it("is not in the menu bar", async () => {
    fakeServer();
    render(<App />);
    await screen.findByRole("list", { name: "Paths" });
    expect(screen.getByRole("banner").textContent).not.toMatch(/h\d+ s\d+ b\d+/);
  });
});
