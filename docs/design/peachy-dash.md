# Peachy Dash

Rule prefix: `DASH` · Numbers: `balance.dash` · Code: `frontend/src/dash/` (`level.ts` the level and what moves in it, `run.ts` moving, `think.ts` how villagers
play, `game.ts` the rules, with what every race shares in `rooms/race.ts`, `race.ts` one phone's part, `paint.ts` drawing), `components/dash/DashScreen.tsx`; its
buttons are the [Peachy Boy](../ux/peachy-boy.md) · Pictures: `DASH_PICTURES`, written by `make-peachy-dash.py`

The Peachy Cart fruits, on legs, race to the right across the farm, in a [room](rooms.md). The idea, the art, ghosts, one level of about 60 seconds with 3 checkpoints,
the pound, the name, no pickups, the four dangers and `finishSeconds` are the user's (2026-12-28); the rest is Claude's, approved by the user.

## A race

- **DASH-1** Peachy Dash is for 2 to 8 in a room, villagers included (free, for nothing: ROOM-2). Everyone in the room races.
- **DASH-2** Everyone else is a ghost: see-through, behind you, with their name. Nobody can touch, block or bump anybody.
- **DASH-3** Everyone has the level to themselves: a beetle somebody squashed or a crate they broke is still there for the others.
- **DASH-4** Each player picks a fruit, the same eight as in Peachy Cart. They all run the same.
- **DASH-5** There is one level, the farm hills, the same for everyone and every time. Without a mistake it takes about 60 seconds. There are no pickups, points or lives.
  *How:* a test plays it to the end, and also at each villager's speed.
- **DASH-6** The lowest time wins, and equal times share the place. Everyone starts together after 3, 2, 1, Go!, and each phone times its own player (as in CART-5).
- **DASH-7** The race ends when every person has finished, `finishSeconds` after the first person does, or at `raceSeconds`. Villagers on the way get a time worked out
  from how far they have left. People who haven't finished come after everyone who has, by how far they are, with "Didn't finish". When someone leaves the race goes on, and
  with one player left it ends.

## Moving

- **DASH-8** Left and right run: quickly up to `walkSpeed`, then slowly up to `topSpeed` for as long as you keep going. Turning, stopping or a wall loses it.
- **DASH-9** A jumps, higher the longer it's held. A press just before landing, or just after an edge, still counts.
- **DASH-10** B in the air is the ground pound: a moment still, then straight down, through any crates, and a moment still on the ground. On the ground B does nothing.
- **DASH-11** Landing on a beetle or a crow, pounding or not, squashes it. Without a pound you bounce, higher with A held.
- **DASH-16** Moving is worked out in fixed steps, so a slow phone shows fewer pictures but its player is as fast.

## The level

- **DASH-12** Beetles walk back and forth, crows wait and swoop, hay bales drop in and roll left, and thorns stay put. Where they are depends only on the race's clock, so
  they're the same on every phone.
- **DASH-13** Touching a danger hurts, and so does a pit. Hay bales and thorns can't be squashed.
- **DASH-14** Hurt, you tumble for a moment and are back at your last checkpoint, or the start. Your beetles, crows and crates are back too. For `safeSeconds` you blink and
  nothing can hurt you; pits still do.
- **DASH-15** There are 3 checkpoints, about 15 seconds apart. The flag goes up when you pass, and it says "Checkpoint!". A phone that was closed goes on from its player's last one.
- **DASH-17** Crates are solid until pounded. Planks can be jumped up through. In the third part, crates in a hill's roof hide a way under it with no dangers.

## Villagers

- **DASH-18** Villagers play by the same rules, on the host's phone. They try moves two seconds ahead and do the ones that get them on. They never pound.
- **DASH-19** They're slower than people can be: Lola the least, then the five fair ones, then the six easy ones, the same as in Golf (GOLF-15). At anything in their way they
  may slip, Lola the most rarely, and just run into it.

## The screen

- **DASH-20** You're a third from the left. The picture follows you along, and up or down only once you stand higher or lower. Above are a bar with how far everyone is, your
  place and your time.
- **DASH-21** The legs go with the ground, not with time.
- **DASH-22** The end is as in Peachy Cart (CART-17). Whoever finishes early sees who is still on the way.
- **DASH-23** With Reduce motion broken crates and squashed crows just go.
- **DASH-24** (device) A race with 8 is smooth on the user's phone, and between two phones the ghosts glide.

## Changing the level

- It's built left to right in `level.ts`: `land` (how long, how much higher, what's on it) and `pit` (how wide, what's over it). A jump clears about 60 up, and at full speed
  about 110 across; from a standstill about 45.
- Keep what moves a question of the clock (`seenAt`), or phones would disagree and villagers couldn't plan. Then run `dash.test.ts`: it says how long the level takes.

## Ideas / not now

- More levels (the user wants one to start with), other settings, sound, and racing your own best time.
