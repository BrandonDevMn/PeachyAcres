import type { ComponentType } from "react";
import { CARROM } from "../carrom/game";
import { CHESS } from "../chess/game";
import { CART } from "../cart/game";
import CartScreen from "../components/cart/CartScreen";
import CarromScreen from "../components/carrom/CarromScreen";
import ChessScreen from "../components/chess/ChessScreen";
import GolfScreen from "../components/golf/GolfScreen";
import PokerScreen from "../components/poker/PokerScreen";
import { GOLF } from "../golf/game";
import { POKER } from "../poker/game";
import { DASH } from "../dash/game";
import DashScreen from "../components/dash/DashScreen";
import { GARDEN_SNAKES } from "../snakes/game";
import SnakesScreen from "../components/snakes/SnakesScreen";
import { TRAIN } from "../train/game";
import TrainScreen from "../components/train/TrainScreen";
import type { AnyGame, Room, RoomView } from "./room";

// Every live game, docs/design/rooms.md (ROOM-22): its rules and its screen. A new one is one more entry here.
// Not loaded lazily: a page still open after a release would ask for a file that is gone.

export interface GameScreenProps {
  room: Room;
  view: RoomView;
  /** The last screen of a finished game was closed. */
  onDone: () => void;
}
export const GAMES: Readonly<Record<string, { rules: AnyGame; Screen: ComponentType<GameScreenProps> }>> = {
  golf: { rules: GOLF, Screen: GolfScreen },
  carrom: { rules: CARROM, Screen: CarromScreen },
  chess: { rules: CHESS, Screen: ChessScreen },
  poker: { rules: POKER, Screen: PokerScreen },
  "mexican-train": { rules: TRAIN, Screen: TrainScreen },
  "peachy-cart": { rules: CART, Screen: CartScreen },
  "peachy-dash": { rules: DASH, Screen: DashScreen },
  "garden-snakes": { rules: GARDEN_SNAKES, Screen: SnakesScreen },
};
