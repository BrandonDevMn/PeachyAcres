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
  it("shows the Your farm tile (spec 031), read as Go to {farm name}, with the farm picture, then Peachyville", async () => {
    await atCrossroads();
    const rows = within(screen.getByRole("list", { name: "Paths" })).getAllByRole("button");
    expect(rows.map((r) => r.getAttribute("aria-label"))).toEqual(["Go to Bramble Farm", "Go to Peachyville", "Go fishing", "Go mining", "Go to The Woods"]); // fishing 020, mining 025, woods 037
    expect(rows[0]).toHaveTextContent("Your farm");
    expect(rows[0]!.querySelector("img")?.getAttribute("src")).toBe("/icons/farm-cottage.png");
  });
});

describe("AC-2: the farm menu", () => {
  it("is titled with the farm name, in the Farm tab, with (spec 022) the Sleep row", async () => {
    await atCrossroads();
    await userEvent.click(goToFarm());
    expect(within(bar()).getByRole("heading", { name: "Bramble Farm" })).toBeInTheDocument();
    // Spec 019, in spec 031's HUD: the date under the title.
    expect(within(bar()).getByText("Spring · Day 1 · Year 1")).toBeInTheDocument();
    // Spec 031: the farm is the Farm tab's first page, so no back button; the tab has its picture.
    expect(within(bar()).queryByRole("button", { name: /Back to/ })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Farm" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("button", { name: "Farm" }).querySelector("img")?.getAttribute("src")).toBe("/icons/farm-cottage.png");
    const main = screen.getByRole("main");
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
    });
  });
});

describe("AC-4: getting around", () => {
  it("the Explore tab returns to the Crossroads; the You tab opens your page", async () => {
    await atCrossroads();
    await userEvent.click(goToFarm());
    await userEvent.click(screen.getByRole("button", { name: "Explore" }));
    expect(await screen.findByRole("heading", { name: "Crossroads" })).toBeInTheDocument();
    await userEvent.click(goToFarm());
    await userEvent.click(screen.getByRole("button", { name: "You" }));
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
