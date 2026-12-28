import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import App from "../src/App";
import Frame from "../src/components/Frame";
import FullScreen from "../src/components/FullScreen";
import LayoutSetting from "../src/components/LayoutSetting";
import Sheet from "../src/components/Sheet";
import { type Fit, HORIZONTAL, VERTICAL, layoutChoice, scaleOf, setLayoutChoice, viewFor } from "../src/frame";
import { BANNER_FOCUS, FARM_BANNERS } from "../src/icons";
import { fakePlayerServer } from "./helpers/fakePlayer";
import { openPlace } from "./helpers/nav";

// Covers docs/ux/layouts.md.

const NONE = { top: 0, right: 0, bottom: 0, left: 0 };
const on = (width: number, height: number, safe = NONE) => ({ width, height, safe });
const turnTo = (innerWidth: number, innerHeight: number) =>
  act(() => {
    Object.assign(window, { innerWidth, innerHeight });
    window.dispatchEvent(new Event("resize"));
  });
const SCREENS = { "upright iPhone": [440, 956], "sideways iPhone": [956, 440], "small phone": [375, 667], "upright iPad": [820, 1180], "sideways iPad": [1180, 820], computer: [1920, 1080], "odd window": [500, 480] } as const;

/** Answers who's playing, and leaves every page waiting for its own data. */
function quietServer() {
  const answers: Record<string, object> = {
    "/api/v1/me/character": { character: { userName: "Wren", iconId: "fox", date: { dayCount: 0, year: 1, month: "sprong", day: 1 }, stats: { energy: { current: 100, max: 100 }, health: { current: 10, max: 10 } } } },
    "/api/v1/me/farm": { farm: { name: "Wren Farm", iconId: "cottage" } },
    "/api/v1/me/inventory": { items: [] },
  };
  vi.stubGlobal("fetch", vi.fn(async (url: string) => (url in answers || url === "/api/v1/me" || url === "/api/v1/health" ? Response.json(answers[url] ?? { ok: true, db: true, signedIn: true }) : new Promise<Response>(() => {}))));
}

describe("LAYOUT-1: two layouts, each one size, grown or shrunk to fit", () => {
  it.each(Object.entries(SCREENS))("either one fits on any screen, whole and centered: %s", (_, [width, height]) => {
    for (const layout of ["vertical", "horizontal"] as const) {
      const view = viewFor(on(width, height), layout);
      expect(view.layout).toBe(layout);
      if (!view.main) continue; // fills the screen
      const { main } = view;
      expect({ width: main.width, height: main.height }).toEqual(layout === "vertical" ? VERTICAL : HORIZONTAL);
      expect(main.left).toBeGreaterThanOrEqual(-0.001);
      expect(main.top).toBeGreaterThanOrEqual(-0.001);
      expect(main.left * 2 + main.width * main.scale).toBeCloseTo(width);
      expect(main.top * 2 + main.height * main.scale).toBeCloseTo(height);
      expect(Math.min(main.left, main.top)).toBeCloseTo(0);
    }
  });
  it("stays clear of the island and the home indicator", () => {
    const main = viewFor(on(956, 440, { top: 0, right: 62, bottom: 21, left: 62 }), "horizontal").main as Fit;
    expect(main.left).toBeGreaterThanOrEqual(62);
    expect(main.top + main.height * main.scale).toBeLessThanOrEqual(440 - 21 + 0.001);
  });
});

describe("LAYOUT-2: Auto goes by the screen's shape", () => {
  it("taller than wide is vertical, wider than tall is horizontal", () => {
    for (const [width, height] of Object.values(SCREENS)) expect(viewFor(on(width, height), "auto").layout).toBe(width > height ? "horizontal" : "vertical");
  });
  it("on an upright phone the vertical layout fills the screen, with no frame", () => {
    expect(viewFor(on(440, 956), "auto").main).toBeNull();
    expect(viewFor(on(375, 667), "vertical").main).toBeNull();
    expect(viewFor(on(820, 1180), "auto").main).not.toBeNull();
  });
});

describe("LAYOUT-3: the setting", () => {
  it("Auto to begin with; a choice works at once, and is kept on the phone", async () => {
    render(
      <Frame>
        <LayoutSetting />
      </Frame>,
    );
    const group = screen.getByRole("group", { name: "Layout" });
    expect(within(group).getAllByRole("radio").map((r) => (r as HTMLInputElement).value)).toEqual(["auto", "vertical", "horizontal"]);
    expect(within(group).getByRole("radio", { name: "Auto" })).toBeChecked();
    expect(screen.getByTestId("stage-main")).toHaveClass("contents");
    await userEvent.click(within(group).getByRole("radio", { name: "Horizontal" }));
    expect(screen.getByTestId("stage-main")).toHaveStyle({ width: "640px", height: "400px" });
    expect(group).toHaveTextContent("Always wide");
    expect(layoutChoice()).toBe("horizontal");
    await userEvent.click(within(group).getByRole("radio", { name: "Auto" }));
    expect(layoutChoice()).toBe("auto");
    expect(window.localStorage.getItem("layout")).toBeNull();
  });
  it("something odd kept on the phone counts as Auto", () => {
    window.localStorage.setItem("layout", JSON.stringify("diagonal"));
    expect(layoutChoice()).toBe("auto");
  });
  it("Vertical stays vertical on a computer, and Horizontal on an upright phone", () => {
    expect(viewFor(on(1920, 1080), "vertical").layout).toBe("vertical");
    expect(viewFor(on(440, 956), "horizontal").layout).toBe("horizontal");
  });
});

it("LAYOUT-4: turning the screen changes the layout and nothing else", async () => {
  fakePlayerServer();
  render(<App />);
  await openPlace("Life Counter");
  const main = screen.getByRole("main");
  const shown = main.querySelector(".screen-fade, section")!;
  expect(screen.queryByTestId("scene")).toBeNull();
  turnTo(956, 440);
  expect(screen.getByTestId("scene")).toBeInTheDocument();
  expect(screen.getByRole("main")).toBe(main);
  expect(main).toContainElement(shown as HTMLElement); // the same page, not a new one
  turnTo(440, 956);
  expect(screen.queryByTestId("scene")).toBeNull();
  expect(screen.getByRole("main")).toBe(main);
});

describe("LAYOUT-5: the horizontal layout", () => {
  it("has the picture, the stats and The Crossroads on the left, and the page as it is on the right", async () => {
    setLayoutChoice("horizontal");
    quietServer();
    render(<App />);
    await screen.findByRole("list", { name: "Todos" });
    const scene = screen.getByTestId("scene");
    await openPlace("Calendar");
    expect(screen.getByTestId("scene")).toBe(scene); // one scene for every page, so nothing flashes
    expect(within(scene).getByTestId("scene-picture")).toHaveAttribute("src", FARM_BANNERS.calendar);
    expect(within(scene).getByTestId("scene-picture")).toHaveAttribute("style", expect.stringContaining(`${BANNER_FOCUS[FARM_BANNERS.calendar]}% 50%`.replace("% 50%", "%")));
    expect(within(scene).getByRole("meter", { name: "Energy" })).toBeInTheDocument();
    expect(within(scene).getByTestId("game-date")).toBeInTheDocument();
    expect(within(scene).getByRole("button", { name: "Open The Crossroads" })).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByTestId("footer")).toBeNull();
    expect(screen.queryByTestId("location-banner")).toBeNull();
    expect(within(screen.getByRole("main")).getByRole("heading", { name: "Calendar" })).toBeInTheDocument();
  });
  it("a picture without a place of its own to look at shows its middle, and every one listed is a banner", () => {
    const all: string[] = Object.values(FARM_BANNERS);
    for (const [src, across] of Object.entries(BANNER_FOCUS)) {
      expect(all).toContain(src);
      expect(across).toBeGreaterThanOrEqual(0);
      expect(across).toBeLessThanOrEqual(100);
    }
  });
});

describe("LAYOUT-6: what fills the screen is always vertical", () => {
  it("a full-screen game has its own vertical frame, with its pop-ups in it; the page's are in the page's frame", () => {
    setLayoutChoice("horizontal");
    turnTo(1180, 820);
    render(
      <Frame>
        <Sheet labelledBy="p" onClosed={() => {}}>{() => <p id="p">Over the page</p>}</Sheet>
        <FullScreen label="Chess" onClose={() => {}}>
          <Sheet labelledBy="g" onClosed={() => {}}>{() => <p id="g">Over the game</p>}</Sheet>
        </FullScreen>
      </Frame>,
    );
    const tall = screen.getByTestId("stage-tall");
    expect(tall).toHaveStyle({ width: "440px", height: "782px" });
    expect(tall).toContainElement(screen.getByRole("dialog", { name: "Chess" }));
    expect(tall).toContainElement(screen.getByText("Over the game"));
    expect(screen.getByTestId("stage-main")).toContainElement(screen.getByText("Over the page"));
  });
  it("on an upright phone it fills the screen in either layout", () => {
    expect(viewFor(on(440, 956), "horizontal").tall).toBeNull();
    expect(viewFor(on(440, 956), "auto").tall).toBeNull();
  });
  it("a game already open stays the same one when the screen turns", () => {
    render(
      <Frame>
        <FullScreen label="Chess" onClose={() => {}}>
          <input aria-label="Kept" />
        </FullScreen>
      </Frame>,
    );
    const kept = screen.getByLabelText("Kept");
    fireEvent.change(kept, { target: { value: "e4" } });
    turnTo(956, 440);
    expect(screen.getByLabelText("Kept")).toBe(kept);
    expect(kept).toHaveValue("e4");
  });
});

it("LAYOUT-7: a finger's way is measured in the frame's own points", () => {
  setLayoutChoice("horizontal");
  turnTo(1280, 800);
  render(
    <Frame>
      <button type="button">Card</button>
    </Frame>,
  );
  expect(scaleOf(screen.getByRole("button", { name: "Card" }))).toBe(2);
  expect(scaleOf(document.body)).toBe(1);
  expect(scaleOf(null)).toBe(1);
});

it("LAYOUT-8: every place on The Crossroads opens in the horizontal layout, with its picture and its name", async () => {
  setLayoutChoice("horizontal");
  quietServer();
  render(<App />);
  await screen.findByTestId("scene");
  const sections = ["You", "Activities", "Your farm", "Town", "Miscellaneous"];
  const open = () => fireEvent.click(screen.getByRole("button", { name: "Open The Crossroads" }));
  open();
  const names = sections.flatMap((s) => within(screen.getByRole("region", { name: s })).getAllByRole("button").map((b) => b.getAttribute("aria-label")!)).filter((n) => n !== "Share");
  expect(names.length).toBeGreaterThan(25);
  for (const name of names) {
    fireEvent.click(within(screen.getByTestId("launcher")).getAllByRole("button", { name }).at(-1)!);
    await waitFor(() => expect(within(screen.getByRole("main")).getAllByRole("heading").length, name).toBeGreaterThan(0));
    expect(screen.getByTestId("scene-picture"), name).toHaveAttribute("src");
    open();
  }
});
