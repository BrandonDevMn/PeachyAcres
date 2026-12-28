import { balance } from "@shared/balance";
import { SKILL } from "../golf/game";
import { CART_PICTURES, menuIcon } from "../icons";
import type { TogetherGame } from "../rooms/game";
import { type RacePlay, placesOf, raceRules } from "../rooms/race";
import type { VillagerId } from "../rooms/villagers";
import { backAt, cartOn, isAt, restOf, unpacked } from "./drive";

// Peachy Cart's rules, docs/design/peachy-cart.md: rooms/race.ts has who finished and when it's over.

const C = balance.cart;

export const FRUITS = ["peach", "blueberry", "lemon", "plum", "cherry", "watermelon", "coconut", "blackberry"] as const;
export type Fruit = (typeof FRUITS)[number];
export const fruitName = (id: Fruit): string => id[0]!.toUpperCase() + id.slice(1);

export type CartPlay = RacePlay;
export { placesOf };

export const paceOf = (who: VillagerId): number => C.villagers[SKILL[who]];

export const CART: TogetherGame<CartPlay> = {
  id: "peachy-cart",
  name: "Peachy Cart",
  about: `Race ${C.laps} laps of the orchard, all at once`,
  icon: menuIcon("peachy-cart"),
  players: [2, 3, 4, 5, 6, 7, 8],
  picks: { ask: "Pick your cart", options: FRUITS.map((id) => ({ id, name: fruitName(id), picture: CART_PICTURES.faces[id] })) },
  pictures: [...Object.values(CART_PICTURES.carts), CART_PICTURES.tree, CART_PICTURES.sky, CART_PICTURES.grass, CART_PICTURES.dirt],
  ...raceRules(C, {
    isAt,
    farOf: (at) => unpacked(at).far,
    finishOf(who, place, at) {
      const cart = cartOn(place, "", paceOf(who));
      if (!at) return restOf(cart, 0);
      backAt(cart, at);
      cart.speed = unpacked(at).speed;
      return restOf(cart, unpacked(at).clock);
    },
  }),
};
