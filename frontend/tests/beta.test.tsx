import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import App from "../src/App";
import { BookScreen, LibraryScreen } from "../src/components/LibraryScreens";
import SettingsScreen from "../src/components/SettingsScreen";
import { BOOKS, booksFor } from "../src/library";
import { openedPlace } from "../src/recentPlaces";
import { isOn, setOn } from "../src/switches";
import { dateFromDayCount } from "../src/calendar";
import { openPlace } from "./helpers/nav";

// Covers docs/ux/misc.md MISC-17 and MISC-18.

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));

const stats = { energy: { current: 80, max: 100 }, health: { current: 10, max: 10 } };
const fight = { id: "b1", enemy: "rattlebones", enemyHp: 6, enemyHpMax: 6, turn: 0, status: "active", placeId: "mosslantern-depths", level: 1 };
function server(battle: object | null = null) {
  let now = battle;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      const at = url.replace("/api/v1", "");
      if (at === "/me") return Response.json({ signedIn: true });
      if (at === "/me/character") return Response.json({ character: { userName: "Wren", iconId: "fox", stats, date: dateFromDayCount(0) } });
      if (at === "/me/farm") return Response.json({ farm: { name: "Wren Farm", iconId: "cottage" } });
      if (at === "/health") return Response.json({ ok: true, db: true });
      if (at === "/me/inventory") return Response.json({ items: [{ itemId: "axe", quantity: 1 }] });
      if (at === "/me/battle") return Response.json({ battle: now });
      if (at === "/me/battle/turns") return Response.json({ battle: (now = { ...fight, turn: 1, status: "fled" }), events: [{ type: "escaped" }], stats });
      throw new Error(`unexpected ${url}`);
    }),
  );
}
const start = async () => {
  render(<App />);
  await screen.findByRole("heading", { name: "Todos" });
};
const launcher = () => screen.getByRole("dialog", { name: "The Crossroads" });
const close = () => userEvent.click(screen.getByRole("button", { name: "Close The Crossroads" }));
const delving = () => within(launcher()).queryAllByRole("button", { name: "Delving" }).length;

describe("MISC-17: the switch", () => {
  it("off at first; it's remembered, and off again forgets", async () => {
    render(<SettingsScreen names={{ farmer: "Wren", farm: "Wren Farm" }} onFarmers={() => {}} onDeleted={() => {}} onOffline={() => {}} />);
    const toggle = screen.getByRole("switch", { name: "Beta features" });
    expect(toggle).not.toBeChecked();
    expect(toggle).toHaveAccessibleDescription("Show things that aren't finished yet.");
    await userEvent.click(toggle);
    expect(toggle).toBeChecked();
    expect(isOn("beta")).toBe(true);
    await userEvent.click(toggle);
    expect([isOn("beta"), window.localStorage.getItem("switch-beta")]).toEqual([false, null]);
  });
});

describe("MISC-18: what's in beta", () => {
  it("Delving is nowhere until the switch is on, and then at once, Recent included", async () => {
    server();
    openedPlace("Wren", "delving");
    await start();
    expect(await screen.findByText("Fish at Lazy Lure Pond")).toBeInTheDocument();
    expect(screen.queryByText("Delve in Mosslantern Depths")).not.toBeInTheDocument();
    expect(await screen.findByText("You need one to fight")).toBeInTheDocument(); // the free Sword
    await userEvent.click(screen.getByRole("button", { name: "Open The Crossroads" }));
    expect(delving()).toBe(0);
    await close();
    await openPlace("Settings");
    await userEvent.click(screen.getByRole("switch", { name: "Beta features" }));
    await userEvent.click(screen.getByRole("button", { name: "Open The Crossroads" }));
    expect(delving()).toBe(2); // Recent and Activities
    await close();
    await openPlace("Todos");
    expect(await screen.findByText("Delve in Mosslantern Depths")).toBeInTheDocument();
    expect(await screen.findByText("You need one to delve")).toBeInTheDocument();
  });

  it("a Delving battle under way still shows, and then goes on to Todos", async () => {
    server(fight);
    render(<App />);
    await screen.findByTestId("battle-fighters");
    await waitFor(() => expect(screen.getByRole("button", { name: "Run" })).toBeEnabled());
    await userEvent.click(screen.getByRole("button", { name: "Run" }));
    await userEvent.click(await screen.findByRole("button", { name: "Continue" }));
    expect(await screen.findByRole("heading", { name: "Todos" })).toBeInTheDocument();
  });

  it("the library leaves out the dungeon and keeps how fights work", () => {
    const words = booksFor(false).flatMap((b) => [b.title, b.about, ...b.sections.flatMap((s) => [s.title ?? "", ...s.lines])]).join("\n");
    for (const hidden of ["Mosslantern", "Delving", "dungeon", "Sasquatch", "Rattlebones"]) expect(words).not.toContain(hidden);
    expect(words).toContain("Your chance to hit is 50%");
    expect(booksFor(false).map((b) => b.id)).toEqual(BOOKS.map((b) => b.id));
    expect(booksFor(true)).toBe(BOOKS);
    const shelf = render(<LibraryScreen onOpen={() => {}} />);
    expect(screen.getByRole("button", { name: /Swords and fighting/ })).toBeInTheDocument();
    shelf.unmount();
    render(<BookScreen id="monsters" />);
    expect(screen.queryByText("The dungeon")).not.toBeInTheDocument();
    expect(screen.getByText("Fighting")).toBeInTheDocument();
  });

  it("with it on, the book has the dungeon again", () => {
    setOn("beta", true);
    render(<BookScreen id="monsters" />);
    expect(screen.getByText("The dungeon")).toBeInTheDocument();
  });
});
