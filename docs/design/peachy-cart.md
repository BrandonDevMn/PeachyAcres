# Peachy Cart

Rule prefix: `CART` · Numbers: `balance.cart` · Code: `frontend/src/cart/` (`track.ts` the loop, `drive.ts` driving, `game.ts` the rules, with what every race
shares in `rooms/race.ts`, `race.ts` one phone's part of a race, `paint.ts` drawing), `components/cart/CartScreen.tsx`, `components/rooms/RaceResults.tsx`; its buttons are the [Peachy Boy](../ux/peachy-boy.md) · Pictures: `CART_PICTURES`,
written by `make-peachy-cart.py`

Fruit in crate carts race around a peach orchard, in a [room](rooms.md). The idea, the art, 3 laps, easy driving and soft bumps are the user's (2026-12-28); the
rest is Claude's, approved by the user.

## A race

- **CART-1** Peachy Cart is for 2 to 8 in a room, villagers included (free, for nothing: ROOM-2). Everyone in the room races.
- **CART-2** Each player picks a fruit: peach, blueberry, lemon, plum, cherry, watermelon, coconut or blackberry. They all drive the same.
- **CART-3** A race is `balance.cart.laps` laps of one track, the orchard loop. There are no items.
- **CART-4** The host's phone puts the carts on the starting grid in a random order. After 3, 2, 1, Go! everyone drives. Nobody moves before Go.
- **CART-5** The lowest time wins, and equal times share the place. Each phone times its own player, from its own Go to the finish line.
  *Why:* a slow connection never costs anyone a win.
- **CART-6** The race ends when every person has finished, `finishSeconds` after the first person does, or at `raceSeconds`. Villagers still driving
  then get the time they would have had. People who haven't finished come after everyone who has, in the order they are on the track, with "Didn't finish".
- **CART-7** When someone leaves, their cart goes and the race goes on. With one player left it ends. Villagers count as players.

## Driving

- **CART-8** Hold A for gas, left and right steer, B or down brakes and then backs up.
- **CART-9** Grass slows a cart to `grass` of its top speed. Trees stop it.
- **CART-10** Carts that touch push each other apart and lose a little speed. Nobody spins or stops.
- **CART-11** Each phone works out its own player's bumps, against the other carts as it sees them. The host's does it for villagers. So a bump can look a
  little different on two phones.
- **CART-12** A lap counts only when its eight parts are driven in order. After a shortcut the screen says "You missed part of the track. Go back!", and
  "Wrong way!" when driving backward.
- **CART-13** Driving is worked out in fixed steps, so a slow phone shows fewer pictures but its cart is as fast.

## Villagers

- **CART-14** Villagers drive by the same rules, on the host's phone, and steer around a slower cart in front. Only their top speed is lower: Lola is the fastest, then the five fair ones, then the six
  easy ones, who are the same as in Golf (GOLF-15). Nobody gets help for being behind.

## The screen

- **CART-15** You see your cart from behind. The screen shows your place, lap and time, and a small map with everyone on it. Other carts have their player's
  name over them when near.
- **CART-16** Select moves the camera closer or farther away. Start opens the menu (PBOY-5); the race doesn't wait.
- **CART-17** At the end everyone's places and times are shown, by name and portrait (ROOM-4), then everyone is back in the room (ROOM-9).
- **CART-18** With Reduce motion there's no shaking on grass and no flying dust.
- **CART-19** (device) A race with 8 carts is smooth on the user's phone, and between two phones the other carts move without jumping.

## How it's drawn

- The ground is one flat picture of the whole track, painted once from the user's grass and dirt, and laid out row by row to the horizon. Rows far away read
  from a smaller copy, or they flicker. So the track is always flat: no hills and no bridges.
- It's drawn about 300 pixels wide and made larger by a whole number, so every pixel is the same size.
- A cart has six angles, turning right, and is flipped for left. The orchard's shape is `CORNERS` in `track.ts`; trees, grid and laps follow from it.

## Ideas / not now

- Sound, more tracks, drifting, items, and racing against your own best time.
