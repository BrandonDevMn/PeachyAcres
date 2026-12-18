import { render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "../src/App";
import AppShell from "../src/components/AppShell";
import { APP_VERSION } from "../src/version";

// Covers docs/specs/005-menus-crossroads.md, AC-1 to AC-6.

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));

const CHARACTER = { userName: "SunnyPeach42", iconId: "plague-doctor" };

function fakeServer(opts: { db?: boolean; character?: object | null; farm?: object | null; signedIn?: boolean } = {}) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      if (url === "/api/auth/me") {
        return opts.signedIn === false ? Response.json({ error: "Not signed in" }, { status: 401 }) : Response.json({ signedIn: true });
      }
      if (url === "/api/character") return Response.json({ character: opts.character === undefined ? CHARACTER : opts.character });
      if (url === "/api/character/name") return Response.json({ userName: "CozyOtter7" });
      if (url === "/api/farm") {
        return Response.json({ farm: opts.farm === undefined ? { name: "Bramble Farm", iconId: "cottage" } : opts.farm });
      }
      if (url === "/api/farm/name") return Response.json({ name: "Juniper Ranch" });
      if (url === "/api/health") return Response.json({ ok: true, db: opts.db ?? true });
      throw new Error(`unexpected ${url}`);
    }),
  );
}

afterEach(() => vi.unstubAllGlobals());

describe("AC-1: the Crossroads after setup", () => {
  it("shows Coming soon where the placeholder used to be", async () => {
    fakeServer();
    render(<App />);
    expect(await screen.findByText("More paths coming soon.")).toBeInTheDocument();
    expect(screen.queryByText("The farm is open!")).not.toBeInTheDocument();
  });
});

describe("AC-2: the menu top bar", () => {
  it("player icon left, small Peachy Acres above the menu name, no version, menu icon right", async () => {
    fakeServer();
    render(<App />);
    await screen.findByText("More paths coming soon.");
    const bar = screen.getByRole("banner");
    const images = within(bar).getAllByRole("img");
    expect(images.map((i) => [i.getAttribute("alt"), i.getAttribute("src")])).toEqual([
      ["SunnyPeach42", "/characters/plague-doctor.png"],
      ["Crossroads", "/menus/crossroads.png"],
    ]);
    const heading = within(bar).getByRole("heading", { name: "Crossroads" });
    const title = within(bar).getByText("Peachy Acres");
    expect(title.className).toContain("text-xs");
    expect(title.compareDocumentPosition(heading)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(within(bar).queryByText(`v${APP_VERSION}`)).not.toBeInTheDocument();
    expect(bar.textContent).not.toMatch(/v\d+\.\d{2}/);
    // Spec 006 turned both icons into buttons; see tests/player-page-menu-info.test.tsx.
    expect(within(bar).queryByRole("link")).not.toBeInTheDocument();
  });

  it("keeps a long menu name from pushing the icons off the screen", () => {
    render(
      <AppShell
        menu={{
          name: "A very long menu name indeed",
          above: "Peachy Acres",
          icon: { src: "/menus/crossroads.png", label: "About it" },
          info: { title: "Long", text: "Long." },
          player: CHARACTER,
          onPlayer: () => {},
        }}
      >
        x
      </AppShell>,
    );
    const heading = within(screen.getByRole("banner")).getByRole("heading");
    expect(heading.className).toContain("truncate");
    for (const img of within(screen.getByRole("banner")).getAllByRole("img")) expect(img.className).toContain("shrink-0");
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
    await screen.findByText(waitFor);
    const bar = screen.getByRole("banner");
    expect(within(bar).getByRole("heading", { name: "Peachy Acres" })).toBeInTheDocument();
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
    expect(screen.queryByText("More paths coming soon.")).not.toBeInTheDocument();
    expect(within(screen.getByRole("banner")).getByRole("heading", { name: "Crossroads" })).toBeInTheDocument();
  });
});

describe("AC-6: no height readout", () => {
  it("is not in the menu bar", async () => {
    fakeServer();
    render(<App />);
    await screen.findByText("More paths coming soon.");
    expect(screen.getByRole("banner").textContent).not.toMatch(/h\d+ s\d+ b\d+/);
  });
});
