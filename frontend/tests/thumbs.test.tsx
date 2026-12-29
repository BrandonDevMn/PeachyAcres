import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Thumbs from "../src/components/thumbs/Thumbs";
import { Hands, MIDDLE, RIM, nothingThumbed, share } from "../src/components/thumbs/hands";

// Covers docs/ux/thumbs.md: which finger does what, and what is drawn under it.

describe("THUMB-1, THUMB-2: which finger does what", () => {
  it("left is the stick and right the button: two thirds upright, half sideways", () => {
    expect(share(440, 956)).toBeCloseTo(2 / 3);
    expect(share(956, 440)).toBe(0.5);
    const h = new Hands();
    h.down(1, 280, 500, 440, 956);
    expect(h.stick?.id).toBe(1);
    h.clear();
    h.down(1, 300, 500, 440, 956);
    expect(h.stick).toBeNull();
    expect(h.buttons.size).toBe(1);
    // The stick can still come after the button.
    h.down(2, 100, 500, 440, 956);
    expect(h.stick?.id).toBe(2);
  });
  it("a second finger is the button anywhere, and each keeps its job across the middle", () => {
    const h = new Hands();
    h.down(1, 100, 500, 440, 956);
    h.down(2, 50, 300, 440, 956);
    expect(h.buttons.has(2)).toBe(true);
    h.move(1, 420, 500);
    expect(h.way).toBe(0);
    expect(h.move(2, 0, 0)).toBe(false);
    h.up(1);
    expect(h.way).toBeNull();
    expect(h.buttons.size).toBe(1);
    h.up(2);
    expect(h.buttons.size).toBe(0);
  });
  it("THUMB-3: a way, not how hard; nothing in its middle; and it follows from its rim", () => {
    const h = new Hands();
    h.down(1, 100, 100, 956, 440);
    h.move(1, 100, 100 + MIDDLE - 1);
    expect(h.way).toBeNull();
    h.move(1, 100, 100 + MIDDLE + 2);
    expect(h.way).toBeCloseTo(Math.PI / 2);
    h.move(1, 100 + RIM * 3, 100);
    expect(h.stick).toMatchObject({ x: 100 + RIM * 2, y: 100 });
    h.move(1, 100 + RIM * 2, 60);
    expect(h.way).toBeCloseTo(-Math.PI / 2);
  });
});

describe("on the screen", () => {
  const held = { current: nothingThumbed() };
  const show = (shut = false) => <Thumbs held={held} shut={shut} says={{ stick: "Steer", button: "Boost" }} />;
  const pad = () => screen.getByTestId("thumbs");
  const touch = (what: "pointerDown" | "pointerMove" | "pointerUp", pointerId: number, clientX: number, clientY: number, pointerType = "touch") => fireEvent[what](pad(), { pointerId, clientX, clientY, pointerType });
  const size = (w: number, h: number) => Object.assign(window, { innerWidth: w, innerHeight: h });
  beforeEach(() => {
    localStorage.clear();
    held.current = nothingThumbed();
  });
  afterEach(() => size(440, 956));

  it("THUMB-1, THUMB-4: each appears under its finger and goes with it; the game reads what they say", () => {
    render(show());
    expect(screen.queryByTestId("stick")).toBeNull();
    touch("pointerDown", 1, 120, 700);
    expect(screen.getByTestId("stick").style).toMatchObject({ left: "120px", top: "700px" });
    touch("pointerMove", 1, 120, 660);
    expect(held.current.way).toBeCloseTo(-Math.PI / 2);
    touch("pointerDown", 2, 400, 600);
    expect(screen.getByTestId("thumb-button").style).toMatchObject({ left: "400px", top: "600px" });
    expect(held.current.button).toBe(true);
    touch("pointerUp", 2, 400, 600);
    touch("pointerUp", 1, 120, 660);
    expect(held.current).toEqual({ way: null, button: false });
    expect(screen.queryByTestId("stick")).toBeNull();
  });
  it("THUMB-7: says what they're for until each has been used, on this phone", () => {
    const { unmount } = render(show());
    expect(screen.getByText("Steer")).toBeInTheDocument();
    touch("pointerDown", 2, 400, 600);
    touch("pointerUp", 2, 400, 600);
    expect(screen.queryByText("Boost")).toBeNull();
    expect(screen.getByText("Steer")).toBeInTheDocument();
    unmount();
    render(show());
    expect(screen.queryByText("Boost")).toBeNull();
    expect(screen.getByText("Steer")).toBeInTheDocument();
  });
  it("THUMB-5: lets go for a pop-up, in the background and when the screen turns", () => {
    const { rerender } = render(show());
    const hold = () => {
      touch("pointerDown", 1, 100, 500);
      touch("pointerMove", 1, 140, 500);
      expect(held.current.way).toBe(0);
    };
    hold();
    rerender(show(true));
    expect(held.current.way).toBeNull();
    rerender(show());
    hold();
    vi.spyOn(document, "hidden", "get").mockReturnValue(true);
    act(() => void document.dispatchEvent(new Event("visibilitychange")));
    expect(held.current.way).toBeNull();
    vi.restoreAllMocks();
    hold();
    act(() => void window.dispatchEvent(new Event("resize")));
    expect(held.current.way).toBe(0);
    size(956, 440);
    act(() => void window.dispatchEvent(new Event("resize")));
    expect(held.current.way).toBeNull();
  });
  it("THUMB-6: arrows or the mouse, and Space or its button", () => {
    render(show());
    fireEvent.keyDown(window, { key: "ArrowUp" });
    fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(held.current.way).toBeCloseTo(-Math.PI / 4);
    fireEvent.keyDown(window, { key: " " });
    expect(held.current.button).toBe(true);
    for (const key of ["ArrowUp", "ArrowRight", " "]) fireEvent.keyUp(window, { key });
    expect(held.current).toEqual({ way: null, button: false });
    touch("pointerMove", 1, 220, 900, "mouse");
    expect(held.current.way).toBeCloseTo(Math.PI / 2);
    touch("pointerDown", 1, 220, 900, "mouse");
    expect(held.current.button).toBe(true);
    expect(screen.queryByTestId("stick")).toBeNull();
    touch("pointerUp", 1, 220, 900, "mouse");
    expect(held.current.button).toBe(false);
  });
});
