import { balance } from "@shared/balance";
import { FRUITS, fruitName } from "../cart/game";
import { SKILL } from "../golf/game";
import { DASH_PICTURES, menuIcon } from "../icons";
import type { TogetherGame } from "../rooms/game";
import { type RacePlay, raceRules } from "../rooms/race";
import type { VillagerId } from "../rooms/villagers";
import { GOAL, START } from "./level";
import { isAt, unpacked } from "./run";

// Peachy Dash's rules, docs/design/peachy-dash.md: rooms/race.ts has who finished and when it's over.

const W = balance.dash;

export interface Skill {
  pace: number;
  slips: number;
}
/** DASH-19: `place` sets villagers who are as good apart a little, or they'd run as one. */
export function skillOf(who: VillagerId, place: number): Skill {
  const { pace, slips } = W.villagers[SKILL[who]];
  return { pace: pace * (1 - place * 0.004), slips };
}
/** Pits and dangers cost a villager about this share of full speed. */
const FLOW = 0.97;

export const DASH: TogetherGame<RacePlay> = {
  id: "peachy-dash",
  name: "Peachy Dash",
  about: "Run and jump across the farm hills, all at once",
  icon: menuIcon("peachy-dash"),
  players: [2, 3, 4, 5, 6, 7, 8],
  picks: { ask: "Pick your runner", options: FRUITS.map((id) => ({ id, name: fruitName(id), picture: DASH_PICTURES.faces[id] })) },
  pictures: [...Object.values(DASH_PICTURES.runners), ...Object.values(DASH_PICTURES.things)],
  ...raceRules(W, {
    isAt,
    farOf: (at) => unpacked(at).x,
    finishOf(who, place, at) {
      const { x, clock } = at ? unpacked(at) : { x: START, clock: 0 };
      return clock + Math.max(0, GOAL - x) / (W.topSpeed * skillOf(who, place).pace * FLOW);
    },
  }),
};
