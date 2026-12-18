import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import App from "../src/App";
import { farmMenu } from "../src/menus";
import { fakePlayerServer } from "./helpers/fakePlayer";

// Covers docs/specs/017-your-farm.md, AC-1 to AC-6.

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));

async function atCrossroads(options?: Parameters<typeof fakePlayerServer>[0]) {
  fakePlayerServer(options);
  render(<App />);
  await screen.findByRole("heading", { name: "Crossroads" });
}

const bar = () => screen.getByRole("banner");
const goToFarm = () => screen.getByRole("button", { name: /Go to Bramble Farm/ });

describe("AC-1: the farm is the first path", () => {
  it("shows Go to {farm name} with the farm picture and line, then Peachyville", async () => {
    await atCrossroads();
    const rows = within(screen.getByRole("list", { name: "Paths" })).getAllByRole("button");
    expect(rows.map((r) => r.querySelector(".font-bold")?.textContent)).toEqual(["Go to Bramble Farm", "Go to Peachyville", "Go fishing", "Go mining"]); // fishing 020, mining 025
    expect(rows[0]).toHaveTextContent("Your home and fields");
    expect(rows[0]!.querySelector("img")?.getAttribute("src")).toBe("/icons/farm-cottage.png");
  });
});

describe("AC-2: the farm menu", () => {
  it("is titled with the farm name, shows its picture, the back row first and (spec 022) the Sleep row", async () => {
    await atCrossroads();
    await userEvent.click(goToFarm());
    expect(within(bar()).getByRole("heading", { name: "Bramble Farm" })).toBeInTheDocument();
    // Spec 019: the date replaces "Peachy Acres" above the title.
    expect(within(bar()).getByText("Sprong 01, Year 01")).toBeInTheDocument();
    const images = within(bar()).getAllByRole("img");
    expect(images.map((i) => i.getAttribute("src"))).toEqual(["/icons/character-fox.png", "/icons/farm-cottage.png"]); // top-bar buttons
    const main = screen.getByRole("main");
    expect(within(main).getAllByRole("button")[0]).toBe(within(main).getByRole("button", { name: "Back to the Crossroads" }));
    expect(within(main).getByRole("button", { name: /Sleep/ })).toBeInTheDocument();
  });
});

describe("AC-3: the farm pop-up", () => {
  it("opens from the farm picture with the farm text", async () => {
    await atCrossroads();
    await userEvent.click(goToFarm());
    await userEvent.click(within(bar()).getByRole("button", { name: "About your farm" }));
    expect(screen.getByRole("dialog", { name: "Bramble Farm" })).toHaveTextContent(
      "Bramble Farm is your farm. Sleep here to get your energy and health back. Soon you will plant, water and harvest here.",
    );
    expect(farmMenu({ name: "X", iconSrc: "/x.png" })).toEqual({
      info: { name: "X", aboutLabel: "About your farm", info: "X is your farm. Sleep here to get your energy and health back. Soon you will plant, water and harvest here." },
      iconSrc: "/x.png",
      parent: "crossroads",
    });
  });
});

describe("AC-4: getting around", () => {
  it("the back row returns to the Crossroads; your icon opens your page", async () => {
    await atCrossroads();
    await userEvent.click(goToFarm());
    await userEvent.click(screen.getByRole("button", { name: "Back to the Crossroads" }));
    expect(await screen.findByRole("heading", { name: "Crossroads" })).toBeInTheDocument();
    await userEvent.click(goToFarm());
    await userEvent.click(within(bar()).getByRole("button", { name: "Open your page" }));
    expect(await screen.findByRole("heading", { name: "SunnyPeach42" })).toBeInTheDocument();
  });
});

describe("AC-5: long farm names", () => {
  it("stay on one line with …", async () => {
    await atCrossroads({ farmName: "Bramble Farm of the Very Long Name Meadows" });
    const row = screen.getByRole("button", { name: /Go to Bramble Farm of the Very Long Name Meadows/ });
    expect(row.querySelector(".font-bold")!.className).toContain("truncate");
    await userEvent.click(row);
    expect(within(bar()).getByRole("heading").className).toContain("truncate");
  });
});

describe("AC-6: database down", () => {
  it("shows the closed message and no rows", async () => {
    await atCrossroads({ db: false });
    expect(screen.getByText("The farm is closed. Try again soon.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Go to Bramble Farm/ })).not.toBeInTheDocument();
  });
});
