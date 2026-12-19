import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import App from "../src/App";
import { farmMenu } from "../src/menus";
import { fakePlayerServer } from "./helpers/fakePlayer";
import { viaMenu } from "./helpers/nav";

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
  it("is titled with the farm name, goes Back to the Crossroads (spec 052), with (spec 022) the Sleep row", async () => {
    await atCrossroads();
    await userEvent.click(goToFarm());
    expect(within(bar()).getByRole("heading", { name: "Bramble Farm" })).toBeInTheDocument();
    // Spec 019, in spec 052's footer.
    expect(within(screen.getByRole("contentinfo")).getByText("Spring 1")).toBeInTheDocument();
    expect(within(bar()).getByRole("button", { name: "Back to the Crossroads" })).toBeInTheDocument();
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
      parent: "crossroads", // spec 052
    });
  });
});

describe("AC-4: getting around", () => {
  it("the Explore tab returns to the Crossroads; the You tab opens your page", async () => {
    await atCrossroads();
    await userEvent.click(goToFarm());
    await userEvent.click(screen.getByRole("button", { name: "Home" }));
    expect(await screen.findByRole("heading", { name: "Crossroads" })).toBeInTheDocument();
    await userEvent.click(goToFarm());
    await viaMenu("You");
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
