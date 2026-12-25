import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import App from "../src/App";
import { farmMenu } from "../src/menus";
import { fakePlayerServer } from "./helpers/fakePlayer";
import { openPlace } from "./helpers/nav";

// Covers the farm page in docs/ux/farm.md and docs/ux/app-shell.md.

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));

async function atStart(options?: Parameters<typeof fakePlayerServer>[0]) {
  fakePlayerServer(options);
  render(<App />);
  await screen.findByRole("heading", { name: "Todos" });
}

const bar = () => screen.getByRole("banner");

describe("FARMUI-1 FARMUI-7 FARMUI-8 FARMUI-9 FARMUI-19, SHELL-6: the farm page", () => {
  it("is titled with the farm name, has no Back, and the date shows in the footer", async () => {
    await atStart();
    await openPlace("Farm");
    expect(within(bar()).getByRole("heading", { name: "Bramble Farm" })).toBeInTheDocument();
    expect(within(screen.getByRole("contentinfo")).getByText("Spring 1")).toBeInTheDocument(); // docs/design/time.md
    expect(within(bar()).queryByRole("button", { name: /^Back/ })).not.toBeInTheDocument();
    expect(farmMenu({ name: "X", iconSrc: "/x.png" })).toEqual({ name: "X", iconSrc: "/x.png" });
  });

  it("the Farm tile shows the farm's picture", async () => {
    await atStart();
    await openPlace("Todos"); // opens and closes the launcher
    const { getByRole } = within(screen.getByTestId("launcher"));
    expect(getByRole("button", { name: "Farm", hidden: true }).querySelector("img")?.getAttribute("src")).toBe("/icons/farm-cottage.png");
  });
});

describe("SHELL-2: long farm names", () => {
  it("stay on one line with …", async () => {
    await atStart({ farmName: "Bramble Farm of the Very Long Name Meadows" });
    await openPlace("Farm");
    expect(within(bar()).getByRole("heading", { name: "Bramble Farm of the Very Long Name Meadows" }).className).toContain("truncate");
  });
});
