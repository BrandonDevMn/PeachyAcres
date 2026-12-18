import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "../src/App";
import { PEACHYVILLE } from "../src/menus";

// Covers docs/specs/007-peachyville.md, AC-1 to AC-6.

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));

function fakeServer(db = true) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      if (url === "/api/v1/me") return Response.json({ signedIn: true });
      if (url === "/api/v1/me/character") return Response.json({ character: { userName: "SunnyPeach42", iconId: "fox" } });
      if (url === "/api/v1/me/farm") return Response.json({ farm: { name: "Bramble Farm", iconId: "cottage" } });
      if (url === "/api/v1/health") return Response.json({ ok: true, db });
      throw new Error(`unexpected ${url}`);
    }),
  );
}

afterEach(() => vi.unstubAllGlobals());

async function atCrossroads(db = true) {
  fakeServer(db);
  render(<App />);
  await screen.findByRole("heading", { name: "Crossroads" });
}

const bar = () => screen.getByRole("banner");
const goToPeachyville = () => screen.getByRole("button", { name: /Go to Peachyville/ });

describe("AC-1: the Crossroads lists Go to Peachyville", () => {
  it("as a row with icon, name and description, then the more-paths note", async () => {
    await atCrossroads();
    const list = screen.getByRole("list", { name: "Paths" });
    const rows = within(list).getAllByRole("button");
    // Spec 017 put the farm row first; Peachyville is second; spec 020 added Go fishing third.
    expect(rows).toHaveLength(4); // + Go mining, spec 025
    const row = rows[1]!;
    expect(row).toHaveTextContent("Go to Peachyville");
    expect(row).toHaveTextContent("The town square, shops and neighbours");
    expect(row.querySelector("img")?.getAttribute("src")).toBe("/icons/menu-peachyville.png");
    expect(screen.getByText("More paths coming soon.")).toBeInTheDocument();
  });
});

describe("AC-2: Peachyville", () => {
  it("opens with Peachy Acres above Peachyville, its icon, the back row first, and (spec 023) Gill", async () => {
    await atCrossroads();
    await userEvent.click(goToPeachyville());
    expect(within(bar()).getByRole("heading", { name: "Peachyville" })).toBeInTheDocument();
    expect(within(bar()).getByText("Peachy Acres")).toBeInTheDocument();
    expect(within(bar()).queryByRole("button", { name: "Back to the Crossroads" })).not.toBeInTheDocument();
    const main = screen.getByRole("main");
    expect(within(main).getAllByRole("button")[0]).toBe(within(main).getByRole("button", { name: "Back to the Crossroads" }));
    const images = within(bar()).getAllByRole("img");
    expect(images.map((i) => i.getAttribute("src"))).toEqual(["/icons/character-fox.png", "/icons/menu-peachyville.png"]);
    expect(screen.getByRole("button", { name: /Gill McReel/ })).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Paths" })).not.toBeInTheDocument();
  });
});

describe("AC-3: the Peachyville pop-up", () => {
  it("explains the town", async () => {
    await atCrossroads();
    await userEvent.click(goToPeachyville());
    await userEvent.click(within(bar()).getByRole("button", { name: "About Peachyville" }));
    expect(screen.getByRole("dialog", { name: "Peachyville" })).toHaveTextContent(PEACHYVILLE.info);
    expect(PEACHYVILLE.info).toBe(
      "Peachyville is the town down the road from your farm. Soon you will shop, trade and meet your neighbours here.",
    );
  });
});

describe("AC-4: getting around", () => {
  it("the back row goes back; your icon opens your page from Peachyville", async () => {
    await atCrossroads();
    await userEvent.click(goToPeachyville());
    await userEvent.click(screen.getByRole("button", { name: "Back to the Crossroads" }));
    expect(within(bar()).getByRole("heading", { name: "Crossroads" })).toBeInTheDocument();
    await userEvent.click(goToPeachyville());
    await userEvent.click(within(bar()).getByRole("button", { name: "Open your page" }));
    expect(within(bar()).getByRole("heading", { name: "SunnyPeach42" })).toBeInTheDocument();
  });
});

describe("AC-5: tap targets", () => {
  it("the row and every top-bar button are at least 44 x 44 points", async () => {
    await atCrossroads();
    for (const b of screen.getAllByRole("button")) {
      expect(b.className, b.getAttribute("aria-label") ?? b.textContent ?? "").toContain("min-h-11");
      expect(b.className).toContain("min-w-11");
    }
    await userEvent.click(goToPeachyville());
    for (const b of screen.getAllByRole("button")) expect(b.className).toContain("min-h-11");
  });
});

describe("AC-6: database down", () => {
  it("shows the closed message and no rows", async () => {
    await atCrossroads(false);
    expect(screen.getByText("The farm is closed. Try again soon.")).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Paths" })).not.toBeInTheDocument();
  });
});
