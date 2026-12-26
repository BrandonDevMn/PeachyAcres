import type { ComponentType } from "react";
import { CARROM } from "../carrom/game";
import { CHESS } from "../chess/game";
import CarromScreen from "../components/carrom/CarromScreen";
import ChessScreen from "../components/chess/ChessScreen";
import GolfScreen from "../components/golf/GolfScreen";
import PokerScreen from "../components/poker/PokerScreen";
import { GOLF } from "../golf/game";
import { POKER } from "../poker/game";
import type { LiveGame } from "./game";
import type { Room, RoomView } from "./room";

// Every live game, docs/design/rooms.md (ROOM-22): its rules and its screen. A new one is one more entry here.
// Not loaded lazily: a page still open after a release would ask for a file that is gone.

export interface GameScreenProps {
  room: Room;
  view: RoomView;
  /** The last screen of a finished game was closed. */
  onDone: () => void;
}
export const GAMES: Readonly<Record<string, { rules: LiveGame<any, any, any>; Screen: ComponentType<GameScreenProps> }>> = { // eslint-disable-line @typescript-eslint/no-explicit-any -- each game knows its own play
  golf: { rules: GOLF, Screen: GolfScreen },
  carrom: { rules: CARROM, Screen: CarromScreen },
  chess: { rules: CHESS, Screen: ChessScreen },
  poker: { rules: POKER, Screen: PokerScreen },
};
