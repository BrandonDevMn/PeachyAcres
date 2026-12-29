import { balance } from "@shared/balance";
import { SNAKE_PICTURES, menuIcon } from "../icons";
import type { TogetherGame } from "../rooms/game";
import { isAt } from "./body";

// Garden Snakes for a room, docs/design/garden-snakes.md. The room only needs to know who's in it and when the host ends it: the field is
// far too busy to be told whole each time something changes, so the host's phone says what happened in words of its own (ROOM-32, `world.ts`).

export type SnakeId = keyof typeof SNAKE_PICTURES.snakes;
export const SNAKES: readonly { id: SnakeId; name: string }[] = [
  { id: "red", name: "Red" },
  { id: "orange", name: "Orange" },
  { id: "yellow", name: "Yellow" },
  { id: "green", name: "Green" },
  { id: "white", name: "White" },
  { id: "blue", name: "Blue" },
  { id: "purple", name: "Purple" },
  { id: "pink", name: "Pink" },
];
export interface SnakesPlay {
  host: string;
  /** SNAKE-2: once it's over, how long everyone was. */
  lengths: Record<string, number> | null;
}
/** What the host says to end it. */
export interface End {
  end: Record<string, number>;
}

export const GARDEN_SNAKES: TogetherGame<SnakesPlay> = {
  id: "garden-snakes",
  name: "Garden Snakes",
  about: "Eat crops, grow long, and don't crash. Come and go as you like",
  icon: menuIcon("garden-snakes"),
  players: [2, 3, 4, 5, 6, 7, 8],
  picks: { ask: "Pick your snake", options: SNAKES.map(({ id, name }) => ({ id, name, picture: SNAKE_PICTURES.faces[id] })) },
  pictures: [...Object.values(SNAKE_PICTURES.snakes), ...Object.values(SNAKE_PICTURES.field)],
  // Whoever made the room sits first in it.
  start: (seats) => ({ host: seats[0]!, lengths: null }),
  leave: (play) => play,
  together: {
    sends: balance.snakes.sends,
    isAt,
    dropIn: true,
    report(play, seat, word) {
      const end = (word as Partial<End> | null)?.end;
      return seat === play.host && !play.lengths && end ? { ...play, lengths: end } : null;
    },
    tick: (play) => play,
    over: (play) => play.lengths !== null,
  },
};
