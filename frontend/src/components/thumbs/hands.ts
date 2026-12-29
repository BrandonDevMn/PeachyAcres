// Which finger does what, docs/ux/thumbs.md (THUMB-1 to THUMB-3), apart from how it's drawn.

/** What a game reads, whenever it likes. */
export interface Thumb {
  /** The way the stick points, in radians, clockwise from right; null for no way. */
  way: number | null;
  button: boolean;
}
export const nothingThumbed = (): Thumb => ({ way: null, button: false });

/** From the stick's middle: nearer says nothing, and the finger pulls the stick along from its rim. In points. */
export const MIDDLE = 10;
export const RIM = 52;

/** THUMB-1: how much of the screen is the stick's. */
export const share = (width: number, height: number): number => (height > width ? 2 / 3 : 1 / 2);

export interface Spot {
  x: number;
  y: number;
}
export class Hands {
  stick: { id: number; x: number; y: number; to: Spot } | null = null;
  readonly buttons = new Map<number, Spot>();

  down(id: number, x: number, y: number, width: number, height: number): void {
    // THUMB-2: a second finger is the button wherever it is.
    if (!this.stick && x < width * share(width, height)) this.stick = { id, x, y, to: { x, y } };
    else this.buttons.set(id, { x, y });
  }
  move(id: number, x: number, y: number): boolean {
    const { stick } = this;
    if (stick?.id !== id) return false;
    stick.to = { x, y };
    const [dx, dy] = [x - stick.x, y - stick.y];
    const far = Math.hypot(dx, dy);
    if (far > RIM) Object.assign(stick, { x: x - (dx * RIM) / far, y: y - (dy * RIM) / far });
    return true;
  }
  up(id: number): void {
    if (this.stick?.id === id) this.stick = null;
    this.buttons.delete(id);
  }
  clear(): void {
    this.stick = null;
    this.buttons.clear();
  }
  /** THUMB-3: a way, not how hard. */
  get way(): number | null {
    if (!this.stick) return null;
    const { x, y, to } = this.stick;
    return Math.hypot(to.x - x, to.y - y) < MIDDLE ? null : Math.atan2(to.y - y, to.x - x);
  }
}
