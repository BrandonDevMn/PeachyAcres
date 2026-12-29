# Rooms

Rule prefix: `ROOM` · Numbers: `balance.rooms` · Code: `frontend/src/rooms/` (`room.ts` the room, `game.ts` what a game must be, `games.ts` the list,
`link.ts` WebRTC, `live.ts` the one this phone is in), `components/rooms/`; `backend/src/routes/rooms.ts`, `game/rooms.ts` · Table: `room_seats`

Players meet in a room at Lola's casino and play a live game together, with townspeople in any seat they like. The phones talk to each other; the
server only helps them find each other, and as little as it can. Everything here is the user's choice (2026-12-26) unless it says otherwise. The games are
[Golf](golf.md), [chess](chess.md), [carrom](carrom.md), [poker](poker.md), [Mexican Train](mexican-train.md), [Peachy Cart](peachy-cart.md), [Peachy Dash](peachy-dash.md) and [Garden Snakes](garden-snakes.md).

## The Rooms tab

- **ROOM-1** Lola's page has a Rooms tab between Games and Talk, for everyone. It says "Free, just for fun", and opens first while in a room, or just out of one.
- **ROOM-2** Rooms and their games cost nothing and give nothing: no Peachies, energy, XP, items, stats, records or leaderboard. They work with no
  energy and no Peachies, and nothing on the farm changes.
  *Why:* it's also what lets a game live on the phones, where anyone could cheat (CLAUDE.md, "Architecture rules").
- **ROOM-3** A farmer is in one room at most, created or joined, never both. In none, the tab has Create a room and a box for a code. In one, it has
  "You're in a room", everyone in it, Go back and Leave, and no way to create or join. The server refuses a second with 409 `already_in_room`, "You're
  already in a room. Leave it first.", and the page offers to leave that one: it's how you learn of a room joined on another phone.
- **ROOM-4** Everyone in a room is shown by name and portrait (AVATAR-29), villagers too, wherever the room or its game names them.

## In a room

- **ROOM-5** Whoever creates a room is its host, who picks the game, adds villagers, kicks anyone and starts. Everyone else sees "Waiting for host".
- **ROOM-6** A room has `balance.rooms.maxPlayers` seats, villagers included. Each game says how many can play it (chess: 2; carrom: 2 or 4).
  Start is off until that many are playing.
- **ROOM-7** Add villager lists the 12 townspeople. Each can be in a room once.
- **ROOM-8** Once the host picks a game, everyone picks theirs (in Golf, a ball; in chess, a side), and nobody can take one that's taken: when two
  tap at once the host's phone decides. The host picks for villagers. Picks can change until Start, which gives players without one a random one that's
  left, and doesn't wait for them. Friends can join until Start, not during a game, unless people can drop into it (ROOM-30).
- **ROOM-9** After a game everyone is back in the room, and the host can start another.
- **ROOM-10** Leave is in the tab, in the room and in the game, and asks first. When the host leaves, the game ends and the room closes for everyone.
  Someone kicked can't come back to that room.
- **ROOM-24** When more people are in the room than a game seats, the host picks who plays, and can change it until Start: in carrom,
  1 v 1 or 2 v 2 too. The host and whoever came first are chosen to begin with. The rest watch. A game for any number, like Golf and poker, takes
  everyone.
- **ROOM-27** Rules (LIBUI-11) is on the game's screen (on the [Peachy Boy](../ux/peachy-boy.md), in its menu) and where everyone picks. The game doesn't wait: the turn's clock runs on, and shows in the pop-up when it's your turn.
- **ROOM-25** Whoever watches sees the whole game live, with "Watching" where a player has their buttons, and can't make a move. When one leaves, the
  game goes on.
- **ROOM-23** With the player elsewhere in the game, a toast says when their room picks a game and when it starts.

## Friends

- **ROOM-11** A room is only on its host's phone until they tap Show code. That gives it a code of `codeLength` letters and digits without look-alikes.
  A room without friends never calls the server, and neither does opening the tab.
- **ROOM-12** The friend's whole version of the game must be the host's. If not, 409 `version_mismatch` says who is behind, by when each was built: "Your
  Peachy Acres is out of date. Close it and open it again, then join." or "The host's Peachy Acres is out of date. Ask them to close it and open it
  again, then join." Going back to a room checks too.
- **ROOM-13** A wrong or closed code is 404 `no_room`, a full room 409 `room_full`, and one not letting anyone in 409 `room_shut`. Tries count against
  the smaller rate limit (BE-15's names limit). Villagers are only known to the host's phone, which turns away a friend there's no seat for (but ROOM-30).
- **ROOM-14** Each friend's phone connects straight to the host's phone (WebRTC), which passes everything on: names, portraits, picks, aiming, moves, where
  players are, kicks and turns. While everyone is connected and a game is on, no phone calls the server about the room; Start itself is one call, that shuts the door. A game people can drop into (ROOM-30) leaves it open.
- **ROOM-15** The host's phone asks who's waiting every `pollSeconds`, for `inviteMinutes` after Show code or until Start; in a game people can drop into, through it too. Then Show code lets people in again.
- **ROOM-16** When two phones can't connect within `connectSeconds`, the friend is told "Couldn't connect. Try the same Wi-Fi." and gives up the seat.
  *Why no relay:* the user wants no new services in the first version. Some networks, mostly cellular and offices, block direct connections.
- **ROOM-26** A game can keep things from players. The host's phone sends each phone only what its player may see, and whoever watches only what everyone
  may see. The host's phone itself holds everything, but shows its player no more than theirs.
  *Why:* somebody's phone has to deal, and the server never hears about a game (ROOM-14).

- **ROOM-28** In a game where everyone plays at once there are no turns. Each phone runs its own player and tells the others where they are `sends`
  times a second; a message that gets lost isn't sent again, because the next one is newer. What decides the game, like a finish time, always arrives.
- **ROOM-30** A game can let people drop in. Show code then works during it, and a friend who joins picks what's left and plays. When all seats are taken and one is a villager's, the
  villager who came last makes room. It goes on even with one player left.
- **ROOM-31** The host can end such a game for everyone, back to the room, without closing the room. A friend's phone can stop waiting for a host's that's gone, when the game says so.
- **ROOM-32** A game without turns can have words of its own between phones (`Room.word`, `onWord`): the host's to all or to one, a friend's to the host. They always arrive, and in order. The
  room doesn't know what they mean.

## Losing each other

- **ROOM-17** A phone not heard from for `lostSeconds` shows as "Reconnecting" to the others. The room is kept on every phone, so after the game is closed
  the tab still says "You're in a room", and Go back connects again through the server and goes on from there.
- **ROOM-18** In a game with turns, while a friend is gone the game goes on, and each of their turns passes after `awaySeconds`, or after a whole turn in a game that says
  so (chess). While the host is gone that game waits; once they're back, friends get time to find them before a turn passes.
- **ROOM-29** In a game without turns nobody waits for a phone that's gone: its player stands still, the clock runs on, and they go on from there when back, unless the game says otherwise (SNAKE-17, SNAKE-23). While
  the host's phone is gone the others can still drive, and the results wait for it.
- **ROOM-19** A room with a code closes `roomHours` after it got it. A closed room never stops anyone creating or joining another.
- **ROOM-20** When the host comes back on another version of the game, the room stays but the game under way starts over.
- **ROOM-21** (device) Two iPhones on one Wi-Fi connect, play a whole game, and get back in after one is closed.

## Adding a game

- **ROOM-22** A room knows nothing of a game's rules. A game either has turns, a `LiveGame`, or everyone plays at once, a `TogetherGame` (`rooms/game.ts`). It's that and a screen, in one entry of `GAMES` (`rooms/games.ts`):
  how many play, what they pick, whose turn it is, what a move does, what villagers do, and what's hidden from whom. The room does the seats, the clock, the phones and coming back.
  *Why:* the user expects more live games.

## Ideas / not now

- A relay for networks that block direct connections (it goes in `link.ts`).
- Villagers' own lines in a game: the user hasn't written any.
- Rooms from the offline page: villagers' games would work there.
