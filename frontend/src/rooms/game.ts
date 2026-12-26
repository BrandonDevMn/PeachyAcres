import type { VillagerId } from "./villagers";

// What a live game has to be for a room to run it, docs/design/rooms.md (ROOM-22). A room knows seats, turns and time; only the game knows
// its own rules. Everything here is plain data that can be sent between phones, and every function is pure.

export interface LiveGame<Play = unknown, Move = unknown, Show = unknown> {
  id: string;
  name: string;
  /** Under its name in the room's list. */
  about: string;
  icon: string;
  /** What each player picks before it starts, no two the same: at least `balance.rooms.maxPlayers` of them. */
  picks: { ask: string; options: readonly { id: string; name: string; picture: string }[] };
  turnSeconds: number;
  start(seats: readonly string[]): Play;
  /** Whose turn it is; null once it's over. */
  turn(play: Play): string | null;
  /** The play after a move, or null when it isn't one that seat can make now. */
  move(play: Play, seat: string, move: unknown): Play | null;
  /** How long screens need to show what a move (or a turn passed, null) did, before the next turn's clock starts. */
  seconds(before: Play, move: Move | null, after: Play): number;
  /** A turn that ran out. */
  pass(play: Play, seat: string): Play;
  /** Somebody left for good. */
  leave(play: Play, seat: string): Play;
  /** What a villager does, and what they show while they think. */
  villager(play: Play, seat: string, who: VillagerId, random: () => number): { move: Move; shows: Show[] };
  /** Plays on while only villagers have anything left to do, so nobody has to watch them. The same play when there's nothing to skip. */
  skip(play: Play, villagers: ReadonlyMap<string, VillagerId>, random: () => number): Play;
}
