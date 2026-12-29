# Garden Snakes

Rule prefix: `SNAKE` · Numbers: `balance.snakes` · Code: `frontend/src/snakes/` (`body.ts` a snake and its way, `field.ts` what every phone knows, `world.ts` what the host's
phone decides, `think.ts` villagers, `part.ts` one phone's part, `paint.ts` drawing, `game.ts` the entry for a room), `components/snakes/SnakesScreen.tsx`; its controls are
[Thumbs](../ux/thumbs.md) · Pictures: `SNAKE_PICTURES`, written by `make-garden-snakes.py`

Everyone is a snake in one field, eating crops to grow and trying to make the others crash, in a [room](rooms.md). The idea, the art, the name, no end, dropping in and out, 8 seats and no
more snakes, the edge, what boosting costs, the controls, filling the screen, the host's phone judging, what happens when a phone goes, starting short every time and both crashing head to
head are the user's (2026-12-28). The rest is Claude's, approved by the user.

## The game

- **SNAKE-1** It is for 2 to 8 in a room, villagers included (free, for nothing: ROOM-2). Everyone in the room plays, and there are no snakes but theirs.
- **SNAKE-2** It has no end and no winner. It goes on until the host taps End game, which asks first and takes everyone back to the room (ROOM-9).
- **SNAKE-3** Everyone plays in one square field, `field` wide. Each player picks a snake, no two the same. They all move the same.
- **SNAKE-4** Your score is your length. The screen shows it, with the three longest snakes and your own place.

## Moving

- **SNAKE-5** A snake never stops. It turns toward where the stick points, at most `turn` degrees a second, and goes straight on when nothing is held.
- **SNAKE-6** Boosting makes it `boost` times as fast and costs `boostCost` length a second, left behind it as crops. A snake at `startLength` can't boost.
- **SNAKE-7** A longer snake is also a little thicker, up to `thickest`. It's never slower.
- **SNAKE-8** Moving is worked out in fixed steps, so a slow phone shows fewer pictures but its snake is as fast.

## Crops

- **SNAKE-9** The field always has at least `crops` crops, of the kinds that grow on the farm. Each adds 1 length, whatever it is.
- **SNAKE-10** The host's phone says where crops are and who got one. Yours disappears as you touch it, and is back a moment later if the host's phone doesn't agree. If two snakes reach one
  together, the first the host hears of gets it.

## Crashing

- **SNAKE-11** You crash when your head touches another snake or the edge of the field. Your own body never hurts you. When two heads meet, both crash.
- **SNAKE-12** The host's phone decides every crash, from where it last heard each snake was. The others hear of it, and nobody's snake crashes before that word comes.
  *Why:* the user's choice (2026-12-28): one answer for everyone. The cost is that a friend may crash into a snake that wasn't quite there on their screen, and that the host never waits.
- **SNAKE-13** A crashed snake turns into crops where it lay, `dropped` of its length. Anyone can eat them.
- **SNAKE-14** You then see your length, how many crashed into you, and who you crashed into, with Play again, Rules and Leave. The field goes on behind it. You start again at `startLength`,
  however long you were. Villagers come back by themselves after `villagerWait` seconds.
- **SNAKE-15** You start at `startLength`, away from the others. For `safeSeconds` you blink, and can't crash or be crashed into.

## Coming and going

- **SNAKE-16** A friend who joins (ROOM-30) picks a snake nobody has and starts like anyone else.
- **SNAKE-17** A friend's phone not heard from for `goneSeconds` has its snake turned into crops. They see Play again when back.
  *Why not standing still, as in ROOM-29:* closing the game would be a way out of a trap.
- **SNAKE-23** When the host's phone isn't heard from for `goneSeconds`, everyone's field stops with "Waiting for the host". Once it's back and has found its friends, 3, 2, 1, and it goes on as it
  was. After `hostSeconds` the game ends: everyone sees their length and is back in the room.
  *How:* the host's phone keeps the field, so it's there after the game was closed too. Friends who can't be found hold it up for `balance.rooms.connectSeconds` at most.

## Villagers

- **SNAKE-18** Villagers play by the same rules, on the host's phone. They look for crops, turn away from what's in front of them, and sometimes cut someone off. Lola is the best, then the five
  fair ones, then the six easy ones, the same as in Golf (GOLF-15).

## The screen

- **SNAKE-19** It fills the screen (LAYOUT-10). The shorter side always shows `view` of the field and the longer side whatever fits, so a wider screen sees more.
  *Why:* the user's choice: what different screens see isn't a balance question here.
- **SNAKE-20** Only your score, the longest snakes and a menu button are over the field. The menu has Keep playing, Rules, Show code and End game (the host), and Leave. The game doesn't wait.
- **SNAKE-24** Every snake has its player's name over its head, villagers' and yours too, the same size however long the snake is.
- **SNAKE-21** With Reduce motion snakes that crash just turn into crops, and nothing shakes.
- **SNAKE-22** (device) A game with 8 long snakes is smooth on the user's phone, both ways up, and between two phones the other snakes move without jumping.

## How phones agree

- The host's phone moves its own snake and the villagers'. Every other phone moves only its own and says where it is `sends` times a second (ROOM-28): the head and the newest 8 dots of its way, so a few
  lost messages leave no hole in its body.
- Everything that counts is `News` from the host's phone, in the game's own words (ROOM-32): crops new and eaten, lengths, who started and who crashed. It's numbered. A phone that missed one asks for
  everything, and so does one that has just come.
  *Why not in the room's play:* that's told whole each time it changes, far too much for a field where something is eaten several times a second.
- A field changes only through `Field.apply`, on the host's phone too, so all of them hold the same.
- Who judges crashes is only in `World.judge`, to change if it feels unfair.

## Ideas / not now

- Each phone judging its own crashes: shown to the user and not chosen (2026-12-28).
- More snakes than seats, a small map, sound, and changing snakes between two tries.
