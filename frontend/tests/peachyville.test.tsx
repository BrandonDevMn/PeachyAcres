import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "../src/App";
import { PEACHYVILLE } from "../src/menus";
import { viaMenu } from "./helpers/nav";

// Covers docs/design/town.md.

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

describe("SHELL-7: the Crossroads lists Go to Peachyville", () => {
  it("as a row with icon, name and what is there (docs/ux/app-shell.md)", async () => {
    await atCrossroads();
    const list = screen.getByRole("list", { name: "Paths" });
    const rows = within(list).getAllByRole("button");
    // docs/ux/app-shell.md put the farm row first; Peachyville is second; docs/design/gathering.md added Go fishing third.
    expect(rows).toHaveLength(5); // + Go mining, docs/design/gathering.md; + The Woods, docs/design/gathering.md
    const row = rows[1]!;
    expect(row).toHaveAccessibleName("Go to Peachyville");
    expect(row).toHaveTextContent("Peachyville");
    expect(row).toHaveAccessibleDescription("Visit the shops");
    expect(row.querySelector("img")?.getAttribute("src")).toBe("/icons/menu-peachyville.png");
    expect(screen.getByRole("list", { name: "Paths" })).toBeInTheDocument();
  });
});

describe("TOWN-1: Peachyville", () => {
  it("opens with Peachyville as the title, the back button first (docs/ux/design-system.md), and (docs/design/town.md) Gill", async () => {
    await atCrossroads();
    await userEvent.click(goToPeachyville());
    expect(within(bar()).getByRole("heading", { name: "Peachyville" })).toBeInTheDocument();
    const back = within(bar()).getAllByRole("button")[0]!;
    expect(back).toHaveAccessibleName("Back to the Crossroads");
    expect(back).toHaveTextContent("‹Back"); // docs/ux/app-shell.md
    expect(screen.getByRole("button", { name: /Gill McReel/ })).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Paths" })).not.toBeInTheDocument();
  });
});

describe("TOWNUI-1, SHELL-3: the Peachyville pop-up", () => {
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

describe("SHELL-6: getting around", () => {
  it("the back row goes back; your icon opens your page from Peachyville", async () => {
    await atCrossroads();
    await userEvent.click(goToPeachyville());
    await userEvent.click(screen.getByRole("button", { name: "Back to the Crossroads" }));
    expect(within(bar()).getByRole("heading", { name: "Crossroads" })).toBeInTheDocument();
    await userEvent.click(goToPeachyville());
    await viaMenu("You");
    expect(within(bar()).getByRole("heading", { name: "SunnyPeach42" })).toBeInTheDocument();
  });
});

describe("FE-11: tap targets", () => {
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

describe("SHELL-8: database down", () => {
  it("shows the closed message and no rows", async () => {
    await atCrossroads(false);
    expect(screen.getByText("The farm is closed. Try again soon.")).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Paths" })).not.toBeInTheDocument();
  });
});
