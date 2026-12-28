import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import PeachyBoy, { directions, nothingHeld } from "../src/components/peachyBoy/PeachyBoy";

// Covers docs/ux/peachy-boy.md.

const held = { current: nothingHeld() };
const select = vi.fn();
const covering = vi.fn();
const down = () => Object.entries(held.current).filter(([, on]) => on).map(([key]) => key).sort();
const boy = (more: Partial<Parameters<typeof PeachyBoy>[0]> = {}) => (
  <PeachyBoy label="A game" shell="#123456" rules="how:golf" held={held} onSelect={select} leaving={(stay) => <button onClick={stay}>Stay</button>} {...more}>
    <p>The game</p>
  </PeachyBoy>
);
/** jsdom lays nothing out: the D-pad's middle is at 100, 100, A at 300, 80 and B at 240, 140. */
function show(more?: Parameters<typeof boy>[0]) {
  const shown = render(boy(more));
  const box = (el: Element, x: number, y: number) => vi.spyOn(el, "getBoundingClientRect").mockReturnValue({ left: x, top: y, width: 0, height: 0 } as DOMRect);
  box(screen.getByTestId("d-pad").firstElementChild!, 100, 100);
  box(screen.getByTestId("button-a"), 300, 80);
  box(screen.getByTestId("button-b"), 240, 140);
  return shown;
}
const touch = (on: "d-pad" | "a-b", what: "pointerDown" | "pointerMove" | "pointerUp" | "pointerCancel", pointerId: number, clientX = 0, clientY = 0) => fireEvent[what](screen.getByTestId(on), { pointerId, clientX, clientY });
beforeEach(() => {
  held.current = nothingHeld();
  select.mockClear();
  covering.mockClear();
});

describe("PBOY-1, PBOY-2: the handheld", () => {
  it("has the game on top and every button below, in the color the game says", () => {
    show();
    expect(screen.getByRole("dialog", { name: "A game" })).toHaveTextContent("The game");
    const buttons = screen.getByRole("group", { name: "Buttons" });
    expect(buttons).toHaveStyle({ backgroundColor: "#123456" });
    for (const id of ["pad-up", "pad-down", "pad-left", "pad-right", "button-a", "button-b"]) expect(buttons).toContainElement(screen.getByTestId(id));
    fireEvent.click(screen.getByRole("button", { name: "Select" }));
    expect(select).toHaveBeenCalledTimes(1);
    expect(down()).toEqual([]);
  });
});

describe("PBOY-3: thumbs", () => {
  it("two at once, and one slides across the D-pad without lifting", () => {
    show();
    touch("a-b", "pointerDown", 1, 305, 85);
    touch("d-pad", "pointerDown", 2, 50, 100);
    expect(down()).toEqual(["a", "left"]);
    expect(screen.getByTestId("pad-left")).toHaveAttribute("data-held", "true");
    touch("d-pad", "pointerMove", 2, 150, 100);
    expect(down()).toEqual(["a", "right"]);
    touch("d-pad", "pointerMove", 2, 140, 60);
    expect(down()).toEqual(["a", "right", "up"]);
    touch("a-b", "pointerMove", 1, 235, 150);
    expect(down()).toEqual(["b", "right", "up"]);
    touch("d-pad", "pointerUp", 2);
    touch("a-b", "pointerCancel", 1);
    touch("a-b", "pointerMove", 1, 300, 80); // lifted already
    expect(down()).toEqual([]);
  });
  it("the middle is no direction, and between two is both", () => {
    expect(directions(3, -4)).toEqual([]);
    expect(directions(0, -40)).toEqual(["up"]);
    expect(directions(0, 40)).toEqual(["down"]);
    expect(directions(-40, 5)).toEqual(["left"]);
    expect(directions(30, 30)).toEqual(["right", "down"]);
  });
});

describe("PBOY-4: everything is let go", () => {
  it("when the game goes to the background or the menu opens", () => {
    show();
    const press = () => touch("a-b", "pointerDown", 1, 300, 80);
    press();
    fireEvent.blur(window);
    expect(down()).toEqual([]);
    press();
    vi.spyOn(document, "hidden", "get").mockReturnValue(true);
    act(() => void document.dispatchEvent(new Event("visibilitychange")));
    expect(down()).toEqual([]);
    press();
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    expect(down()).toEqual([]);
  });
});

describe("PBOY-5: the menu", () => {
  it("Start opens it, with the rules, what the game adds, and Leave, which asks", () => {
    show({ note: "It goes on.", menu: <button>More</button> });
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    expect(screen.getByRole("region", { name: "A game" })).toHaveTextContent("It goes on.");
    expect(screen.getByRole("button", { name: "More" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Rules" }));
    expect(screen.getByRole("dialog", { name: "How to play Golf" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Leave" }));
    fireEvent.click(screen.getByRole("button", { name: "Stay" }));
    expect(screen.queryByRole("region", { name: "A game" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    fireEvent.click(screen.getByRole("button", { name: "Keep playing" }));
    expect(screen.queryByRole("region", { name: "A game" })).toBeNull();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.getByRole("region", { name: "A game" })).toBeInTheDocument();
  });
  it("something of the game's over it closes it, and Escape is the game's", () => {
    const { rerender } = show();
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    rerender(boy({ cover: { shown: <p>Results</p>, onClose: covering } }));
    expect(screen.getByText("Results")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "A game" })).toBeNull();
    fireEvent.keyDown(window, { key: "x" });
    expect(down()).toEqual([]);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(covering).toHaveBeenCalled();
  });
});

describe("PBOY-6: a keyboard", () => {
  it("arrows, X, Z, Enter and Shift", () => {
    show();
    for (const key of ["ArrowLeft", "ArrowUp", "x", "z"]) fireEvent.keyDown(window, { key });
    expect(down()).toEqual(["a", "b", "left", "up"]);
    fireEvent.keyUp(window, { key: "z" });
    fireEvent.keyUp(window, { key: "q" });
    fireEvent.keyDown(window, { key: "q" });
    expect(down()).toEqual(["a", "left", "up"]);
    fireEvent.keyDown(window, { key: "Shift" });
    expect(select).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(window, { key: "Enter" });
    expect(screen.getByRole("region", { name: "A game" })).toBeInTheDocument();
    expect(down()).toEqual([]);
  });
});
