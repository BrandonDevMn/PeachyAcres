import type { VillagerId } from "./villagers";

// What a live game has to be for a room to run it, docs/design/rooms.md (ROOM-22). A room knows seats, turns and time; only the game knows
// its own rules. Everything here is plain data that can be sent between phones, and every function is pure.

export interface PickOption {
  id: string;
  name: string;
  picture: string;
}

/** What every game has, with turns or without. */
export interface GameBase<Play> {
  id: string;
  name: string;
  /** Under its name in the room's list. */
  about: string;
  icon: string;
  /** How many can play, fewest first (ROOM-6). Whoever else is in the room watches (ROOM-24). */
  players: readonly number[];
  /** What each player picks before it starts, no two the same: at least as many as play. */
  picks: { ask: string; options: readonly PickOption[] };
  /** The ones on offer when this many play, for a game where that matters. */
  offers?(players: number): readonly PickOption[];
  /** Large ones its screen needs, fetched while everyone picks. */
  pictures?: readonly string[];
  start(seats: readonly string[], picks: Readonly<Record<string, string>>, random: () => number): Play;
  /** Somebody left for good. */
  leave(play: Play, seat: string): Play;
}

/** A game with turns. */
export interface LiveGame<Play = unknown, Move = unknown, Show = unknown> extends GameBase<Play> {
  together?: undefined;
  turnSeconds: number;
  /** ROOM-18: how long the turn of someone who's gone waits, when it isn't the room's `awaySeconds`. */
  awaySeconds?: number;
  /** Whose turn it is; null once it's over. */
  turn(play: Play): string | null;
  /** The play after a move, or null when it isn't one that seat can make now. */
  move(play: Play, seat: string, move: unknown): Play | null;
  /** How long screens need to show what a move (or a turn passed, null) did, before the next turn's clock starts. */
  seconds(before: Play, move: Move | null, after: Play): number;
  /** A turn that ran out. */
  pass(play: Play, seat: string): Play;
  /** What a villager does, and what they show while they think. */
  villager(play: Play, seat: string, who: VillagerId, random: () => number): { move: Move; shows: Show[] };
  /** What only chance decides, after anything happened: the host's phone deals. The same play when there's nothing to. */
  deal?(play: Play, random: () => number): Play;
  /** ROOM-26: the play as this seat may see it, or, for null, as anyone may. Without it nothing is hidden. */
  seenBy?(play: Play, seat: string | null): Play;
  /** Plays on while only villagers have anything left to do, so nobody has to watch them. The same play when there's nothing to skip. */
  skip(play: Play, villagers: ReadonlyMap<string, VillagerId>, random: () => number): Play;
}

/** Where a player is in a game without turns, as short as it goes: it's sent many times a second. */
export type At = readonly number[];
/** The last one heard of a player, and when, by this phone's clock. */
export interface Heard {
  at: At;
  when: number;
}

/** ROOM-28: a game where everyone plays at once. Each phone's screen runs its own player; the room carries where they are. */
export interface TogetherGame<Play = unknown> extends GameBase<Play> {
  together: {
    /** How many times a second a phone says where its player is. */
    sends: number;
    /** Whether that can be somewhere at all: it comes from another phone. */
    isAt(at: unknown): at is At;
    /** Something that counts, such as a finish: the play after it, or null when it can't be. */
    report(play: Play, seat: string, word: unknown, now: number): Play | null;
    /** What time does, asked of the host's phone every second and after each report. The same play when nothing. */
    tick(play: Play, now: number, heard: ReadonlyMap<string, Heard>, villagers: ReadonlyMap<string, VillagerId>): Play;
    over(play: Play): boolean;
    /** ROOM-30: friends can come in while it goes on, and it goes on with one player left. */
    dropIn?: boolean;
  };
}
