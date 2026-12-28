import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Painter, type Scene, type Shown } from "../src/cart/paint";
import { headingAt, pointAt } from "../src/cart/track";

// Covers docs/design/peachy-cart.md CART-15 and CART-16: what is drawn where. The pictures themselves are looked at, not tested.

/** A canvas that only remembers what was drawn on it. */
const drawn: { on: HTMLCanvasElement; args: unknown[] }[] = [];
let loaded = true;
beforeEach(() => {
  drawn.length = 0;
  loaded = true;
  vi.stubGlobal("DOMMatrix", class { scale() { return this; } });
  vi.spyOn(HTMLImageElement.prototype, "complete", "get").mockImplementation(() => loaded);
  vi.spyOn(HTMLImageElement.prototype, "naturalWidth", "get").mockReturnValue(1056);
  vi.spyOn(HTMLImageElement.prototype, "naturalHeight", "get").mockReturnValue(1200);
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(function (this: HTMLCanvasElement) {
    const image = (width: number, height: number) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) });
    const known: Record<string, unknown> = {
      canvas: this,
      drawImage: (...args: unknown[]) => void drawn.push({ on: this, args }),
      createImageData: image,
      getImageData: (_x: number, _y: number, w: number, h: number) => image(w, h),
      createPattern: () => ({ setTransform: () => {} }),
    };
    return new Proxy(known, { get: (o, k: string) => o[k] ?? (() => {}), set: () => true }) as never;
  });
});
afterEach(() => vi.unstubAllGlobals());

function canvas(width = 440, height = 480) {
  const c = document.createElement("canvas");
  Object.defineProperties(c, { clientWidth: { value: width }, clientHeight: { value: height } });
  return c;
}
const at = (i: number, seat: string, more: Partial<Shown> = {}): Shown => ({ seat, fruit: "peach", ...pointAt(i), heading: headingAt(i), wheel: 0, shaking: false, ...more });
const scene = (carts: Shown[], far = false): Scene => ({ heading: carts[0]!.heading, carts, far });

describe("CART-15: from behind your own cart", () => {
  it("it stands low in the middle, those ahead are higher and smaller, and those behind aren't drawn", () => {
    const spots = Painter.on(canvas())!.draw(scene([at(50, "me"), at(58, "ahead"), at(36, "behind")]));
    const me = spots.get("me")!;
    const ahead = spots.get("ahead")!;
    expect(me.x).toBeCloseTo(0.5);
    expect(me.y).toBeGreaterThan(0.6);
    expect(ahead.y).toBeLessThan(me.y);
    expect(ahead.wide).toBeLessThan(me.wide);
    expect(spots.has("behind")).toBe(false);
  });
  it("CART-16: farther away, it's smaller", () => {
    const p = Painter.on(canvas())!;
    const near = p.draw(scene([at(50, "me")])).get("me")!.wide;
    expect(p.draw(scene([at(50, "me")], true)).get("me")!.wide).toBeLessThan(near);
  });
  it("few pixels, made large by a whole number", () => {
    vi.stubGlobal("devicePixelRatio", 3);
    const c = canvas();
    Painter.on(c)!.draw(scene([at(50, "me")]));
    expect([c.width, c.height]).toEqual([330, 360]);
  });
  it("shows the nearest of six angles, and shrinks each once", () => {
    const c = canvas();
    const p = Painter.on(c)!;
    // The first copy taken from the cart's row of angles says which one.
    const angle = (heading: number, shaking = false) => {
      drawn.length = 0;
      p.draw(scene([at(50, "me"), at(56, "you", { heading: headingAt(50) + heading, fruit: "lemon", shaking })]));
      return drawn.filter((d) => d.on !== c && d.args[0] instanceof HTMLImageElement && String((d.args[0] as HTMLImageElement).src).includes("cart-lemon")).map((d) => (d.args[1] as number) / 176);
    };
    expect(angle(0)).toEqual([0]);
    expect(angle(0)).toEqual([]);
    expect(angle(0.45, true)).toEqual([1]);
    expect(angle(-0.45)).toEqual([1]); // flipped
    expect(angle(1.6)).toEqual([3]);
    expect(angle(3.1)).toEqual([5]);
  });
  it("draws what it can before the pictures are there, and nothing with no room or no canvas", () => {
    loaded = false;
    expect(Painter.on(canvas())!.draw(scene([at(50, "me")])).has("me")).toBe(true);
    expect(drawn).toEqual([]);
    expect(Painter.on(canvas(0, 0))!.draw(scene([at(50, "me")])).size).toBe(0);
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    expect(Painter.on(canvas())).toBeNull();
  });
});
