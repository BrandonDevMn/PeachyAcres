import type { At, GameBase, Heard, TogetherGame } from "./game";
import type { VillagerId } from "./villagers";

// What the races in rooms share (Peachy Cart and Peachy Dash): who has finished, when it's over and who came where. Each race has its own
// driving and level.

export interface RacePlay {
  /** Everyone in it, in the order they were drawn (CART-4). */
  grid: string[];
  /** Each finisher's time, in thousandths of a second. */
  times: Record<string, number>;
  /** How far those got who hadn't finished when it ended. */
  far: Record<string, number>;
  /** By the host's clock: when it began, and when it ends now that somebody has finished. */
  began: number | null;
  ends: number | null;
  over: boolean;
}

export interface RaceNumbers {
  countSeconds: number;
  finishSeconds: number;
  raceSeconds: number;
  sends: number;
}
export interface RaceOwn {
  isAt(at: unknown): at is At;
  /** How far along that is. */
  farOf(at: At): number;
  /** In seconds, when a villager who was last heard there (null: nowhere yet) would have finished. */
  finishOf(who: VillagerId, place: number, at: At | null): number;
}

/** The rules of a race, for a `TogetherGame`. */
export function raceRules(n: RaceNumbers, own: RaceOwn): Pick<GameBase<RacePlay>, "start" | "leave"> & { together: TogetherGame<RacePlay>["together"] } {
  /** Villagers on the way get the time they would have had; people get how far they were. */
  const closed = (play: RacePlay, heard: ReadonlyMap<string, Heard>, villagers: ReadonlyMap<string, VillagerId>): RacePlay => {
    const times = { ...play.times };
    const far: Record<string, number> = {};
    play.grid.forEach((seat, place) => {
      if (times[seat] !== undefined) return;
      const at = heard.get(seat)?.at ?? null;
      const who = villagers.get(seat);
      if (who) times[seat] = Math.round(own.finishOf(who, place, at) * 1000);
      else far[seat] = at ? own.farOf(at) : -1000;
    });
    return { ...play, times, far };
  };
  return {
    start(seats, _picks, random) {
      const left = [...seats];
      const grid: string[] = [];
      while (left.length) grid.push(left.splice(Math.floor(random() * left.length), 1)[0]!);
      return { grid, times: {}, far: {}, began: null, ends: null, over: false };
    },
    leave(play, seat) {
      const { [seat]: _, ...times } = play.times;
      return { ...play, grid: play.grid.filter((s) => s !== seat), times };
    },
    together: {
      sends: n.sends,
      isAt: own.isAt,
      report(play, seat, word) {
        const ms = (word as { ms?: unknown } | null)?.ms;
        if (play.over || typeof ms !== "number" || !(ms > 0) || !Number.isFinite(ms) || !play.grid.includes(seat) || play.times[seat] !== undefined) return null;
        return { ...play, times: { ...play.times, [seat]: Math.round(ms) } };
      },
      tick(play, now, heard, villagers) {
        if (play.over) return play;
        if (play.began === null) return { ...play, began: now };
        const people = play.grid.filter((s) => !villagers.has(s));
        const done = people.filter((s) => play.times[s] !== undefined);
        const ends = play.ends ?? (done.length ? now + n.finishSeconds * 1000 : null);
        const late = now >= Math.min(ends ?? Infinity, play.began + (n.countSeconds + n.raceSeconds) * 1000);
        if (done.length < people.length && !late) return ends === play.ends ? play : { ...play, ends };
        return { ...closed(play, heard, villagers), ends, over: true };
      },
      over: (play) => play.over,
    },
  };
}

export interface Place {
  seat: string;
  /** From 1; the same for equal times. */
  place: number;
  ms: number | null;
}
/** Everyone in order: by time, then by how far they are. */
export function placesOf(play: RacePlay, far: (seat: string) => number = (s) => play.far[s] ?? 0): Place[] {
  const order = [...play.grid].sort((a, b) => (play.times[a] ?? Infinity) - (play.times[b] ?? Infinity) || far(b) - far(a) || 0);
  const places: Place[] = [];
  order.forEach((seat, i) => {
    const ms = play.times[seat] ?? null;
    const before = places[i - 1];
    places.push({ seat, ms, place: before && ms !== null && before.ms === ms ? before.place : i + 1 });
  });
  return places;
}

export const clockText = (ms: number, digits: 1 | 2 = 2): string => {
  const least = digits === 1 ? 100 : 10;
  const n = Math.floor(Math.max(0, ms) / least) * least;
  return `${Math.floor(n / 60_000)}:${((n % 60_000) / 1000).toFixed(digits).padStart(digits + 3, "0")}`;
};
export const placeText = (n: number): string => `${n}${["st", "nd", "rd"][n - 1] ?? "th"}`;
