import RulesButton from "../Rules";
import { balance } from "@shared/balance";
import { useEffect, useState } from "react";
import { GAMES } from "../../rooms/games";
import { closeRoom, leaveRoom, useRoom } from "../../rooms/live";
import { type Room, type RoomView, type Seat, forEveryone, offersOf } from "../../rooms/room";
import { VILLAGERS, villagerLooks, villagerName } from "../../rooms/villagers";
import AvatarHead from "../AvatarHead";
import MenuItemRow from "../MenuItemRow";
import Sheet, { sheetBody, sheetList } from "../Sheet";
import { LeaveRoom } from "./RoomsTab";
import { Card, Problem, mainButton, sideButton } from "./ui";

// Inside a room, docs/design/rooms.md (ROOM-4 to ROOM-9, ROOM-15, ROOM-17). It draws no game: GAMES has their screens.

/** Everyone, with what the host can do about them. */
function Seats({ room, view, onAdd }: { room: Room; view: RoomView; onAdd: () => void }) {
  const { state, me, hosting } = view;
  return (
    <Card title={`In the room (${state.seats.length} of ${balance.rooms.maxPlayers})`}>
      <ul aria-label="Players" className="flex flex-col gap-2">
        {state.seats.map((s) => (
          <li key={s.id} className="flex items-center gap-3">
            <AvatarHead avatar={s.avatar} armor={s.armor} className={`h-12 w-12 rounded-xl ${s.away ? "opacity-40" : ""}`} />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold">{s.userName}</span>
              <span className="block text-sm text-bark/70">{s.away ? "Reconnecting…" : [s.id === state.host && "Host", s.id === me && "You", s.villager && "Villager"].filter(Boolean).join(" · ") || "Ready"}</span>
            </span>
            {hosting && s.id !== me && (
              <button type="button" aria-label={`Kick ${s.userName}`} onClick={() => room.kick(s.id)} className="min-h-11 min-w-11 rounded-xl px-3 font-semibold text-red-700 active:bg-peach-100">
                Kick
              </button>
            )}
          </li>
        ))}
      </ul>
      {hosting && (
        <button type="button" onClick={onAdd} disabled={state.seats.length >= balance.rooms.maxPlayers} className={sideButton}>
          Add villager
        </button>
      )}
    </Card>
  );
}

/** ROOM-11, ROOM-15. */
function Code({ room, view }: { room: Room; view: RoomView }) {
  const [asking, setAsking] = useState(false);
  const show = (what: () => Promise<void>) => {
    setAsking(true);
    void what().finally(() => setAsking(false));
  };
  return (
    <Card title="Play with friends">
      {view.open && view.code ? (
        <>
          <p aria-label="Room code" className="rounded-xl bg-peach-100 py-2 text-center font-rounded text-3xl font-bold tracking-[0.3em] select-text">
            {view.code}
          </p>
          <p className="text-sm">Friends open The Lucky Peach, tap Rooms and type this code. It works for {balance.rooms.inviteMinutes} minutes{room.game?.together?.dropIn ? ", also after you start" : ", or until you start"}.</p>
        </>
      ) : (
        <>
          <button type="button" disabled={asking} onClick={() => show(() => room.showCode())} className={sideButton}>
            {asking ? "Getting your code…" : "Show code"}
          </button>
        </>
      )}
      <Problem>{view.problem}</Problem>
      {view.elsewhere && (
        <button type="button" disabled={asking} onClick={() => show(() => room.leaveOther())} className={sideButton}>
          Leave the other room
        </button>
      )}
    </Card>
  );
}

function AddVillager({ room, view, onClosed }: { room: Room; view: RoomView; onClosed: () => void }) {
  const left = VILLAGERS.filter((v) => !view.state.seats.some((s) => s.villager === v));
  return (
    <Sheet labelledBy="add-villager" onClosed={onClosed}>
      {(close) => (
        <div className={sheetBody}>
          <h2 id="add-villager" className="text-xl font-bold text-peach-600">
            Add villager
          </h2>
          <ul className={sheetList}>
            {left.map((v) => (
              <li key={v}>
                <button
                  type="button"
                  onClick={() => {
                    room.addVillager(v);
                    close();
                  }}
                  className="flex min-h-14 w-full items-center gap-3 rounded-2xl px-2 py-1 text-left font-semibold ring-1 ring-peach-100 active:bg-peach-100"
                >
                  <AvatarHead {...villagerLooks(v)} className="h-11 w-11 rounded-xl" />
                  {villagerName(v)}
                </button>
              </li>
            ))}
          </ul>
          <button type="button" onClick={close} className={sideButton}>
            Cancel
          </button>
        </div>
      )}
    </Sheet>
  );
}

/** ROOM-24: who plays, when the room has more people than the game does; the host decides. */
function WhoPlays({ room, view }: { room: Room; view: RoomView }) {
  const { state, me, hosting } = view;
  const game = room.game!;
  const sizes = game.players.filter((n) => n <= state.seats.length);
  const { size, playing } = state;
  if (forEveryone(game) || (state.seats.length <= size && sizes.length < 2)) return null;
  const free = size - playing.length;
  return (
    <Card title="Who plays">
      {hosting && sizes.length > 1 && (
        <div role="group" aria-label="How many play" className="flex gap-2">
          {sizes.map((n) => (
            <button key={n} type="button" aria-pressed={n === size} onClick={() => room.setSize(n)} className={`min-h-11 flex-1 rounded-xl font-semibold ${n === size ? "bg-peach-600 text-white" : "bg-peach-100"}`}>
              {n / 2} v {n / 2}
            </button>
          ))}
        </div>
      )}
      <ul aria-label="Who plays" className="flex flex-col gap-2">
        {state.seats.map((s) => {
          const plays = playing.includes(s.id);
          return (
            <li key={s.id} className="flex min-h-11 items-center gap-3">
              <AvatarHead avatar={s.avatar} armor={s.armor} className={`h-9 w-9 rounded-lg ${plays ? "" : "opacity-50"}`} />
              <span className="min-w-0 flex-1 truncate font-semibold">{s.id === me ? "You" : s.userName}</span>
              {hosting ? (
                <button
                  type="button"
                  aria-label={`${s.id === me ? "You" : s.userName}: ${plays ? "playing" : "watching"}`}
                  aria-pressed={plays}
                  disabled={!plays && free <= 0}
                  onClick={() => room.setPlaying(s.id, !plays)}
                  className={`min-h-11 min-w-24 rounded-xl px-3 text-sm font-semibold ${plays ? "bg-peach-600 text-white" : "bg-peach-100 disabled:opacity-60"}`}
                >
                  {plays ? "Playing" : "Watching"}
                </button>
              ) : (
                <span className="text-sm text-bark/70">{plays ? "Playing" : "Watching"}</span>
              )}
            </li>
          );
        })}
      </ul>
      {hosting && state.seats.length > size && <p className="text-sm">{free > 0 ? `Pick ${free} more to play.` : "To swap, tap someone who's playing first."}</p>}
    </Card>
  );
}

/** ROOM-8: everyone picks theirs, and the host the villagers'. */
function Picking({ room, view }: { room: Room; view: RoomView }) {
  const { state, me, hosting } = view;
  const game = room.game!;
  const plays = (id: string) => state.playing.includes(id);
  const mine = [me, ...(hosting ? state.seats.filter((s) => s.villager).map((s) => s.id) : [])].filter(plays);
  const options = offersOf(game, state.size);
  // The large ones are there by Start.
  useEffect(() => {
    for (const src of game.pictures ?? []) new Image().src = src;
  }, [game]);
  const [chosen, setChosen] = useState(me);
  const who = mine.includes(chosen) ? chosen : mine[0];
  const pick = (id: string) => {
    if (who) room.pick(id, who);
    // On to the next villager without one.
    const next = mine.find((s) => s !== who && !state.picks[s]);
    if (hosting && next) setChosen(next);
  };
  const takenBy = (id: string): Seat | undefined => state.seats.find((s) => state.picks[s.id] === id);
  return (
    <Card title={who ? game.picks.ask : "You're watching this one"}>
      {(mine.length > 1 || (who && who !== me)) && (
        <div role="group" aria-label="Picking for" className="flex flex-wrap gap-2">
          {mine.map((id) => {
            const s = state.seats.find((x) => x.id === id)!;
            return (
              <button key={id} type="button" aria-pressed={id === who} onClick={() => setChosen(id)} className={`flex min-h-11 items-center gap-2 rounded-xl px-2 text-sm font-semibold ${id === who ? "bg-peach-600 text-white" : "bg-peach-100"}`}>
                <AvatarHead avatar={s.avatar} armor={s.armor} className="h-8 w-8 rounded-lg" />
                {id === me ? "You" : s.userName}
              </button>
            );
          })}
        </div>
      )}
      <ul aria-label={game.picks.ask} className="grid grid-cols-4 gap-2">
        {options.map((o) => {
          const by = takenBy(o.id);
          return (
            <li key={o.id}>
              <button
                type="button"
                aria-label={by ? `${o.name}, ${by.id === me ? "yours" : by.userName}` : o.name}
                aria-pressed={by?.id === who}
                disabled={!who || (!!by && by.id !== who)}
                onClick={() => pick(o.id)}
                className={`relative flex w-full flex-col items-center gap-1 rounded-xl p-2 text-xs font-semibold ${by?.id === who ? "bg-peach-100 ring-2 ring-peach-600" : "bg-white ring-1 ring-peach-100"}`}
              >
                <img src={o.picture} alt="" className={`h-12 w-12 ${by && by.id !== who ? "opacity-40" : ""}`} />
                {o.name}
                {by && <AvatarHead avatar={by.avatar} armor={by.armor} className="absolute right-0.5 top-0.5 h-7 w-7 rounded-lg ring-2 ring-white" />}
              </button>
            </li>
          );
        })}
      </ul>
      <RulesButton look="wide" page={`how:${game.id}`} />
      {hosting ? (
        <>
          {state.seats.length < game.players[0]! && <p className="text-center font-semibold">Add a villager or show your code: it takes {game.players[0]} to play.</p>}
          <button type="button" disabled={!room.canStart()} onClick={() => room.start()} className={mainButton}>
            Start
          </button>
          <button type="button" onClick={() => room.pickGame(null)} className={sideButton}>
            Another game
          </button>
        </>
      ) : (
        <p role="status" className="text-center font-semibold">
          Waiting for host
        </p>
      )}
    </Card>
  );
}

export default function RoomScreen({ farmer, onBack }: { farmer: string; onBack: () => void }) {
  const now = useRoom(farmer);
  const [leaving, setLeaving] = useState(false);
  const [adding, setAdding] = useState(false);
  // A game that ended before this page opened isn't shown again.
  const [seen, setSeen] = useState(() => (now && now.view.state.stage !== "playing" ? now.view.state.moves : -1));
  if (!now || now.view.over) {
    return (
      <Card title={now?.view.over?.why ?? "You're not in a room"}>
        <button
          type="button"
          onClick={() => {
            closeRoom(farmer);
            onBack();
          }}
          className={mainButton}
        >
          Back to Rooms
        </button>
      </Card>
    );
  }
  const { room, view } = now;
  const { state, hosting, lost } = view;
  const Game = state.game && (state.stage === "playing" || (state.stage === "room" && state.last && seen !== state.moves)) ? GAMES[state.game]!.Screen : null;
  return (
    <div className="flex flex-col gap-4">
      {lost && (
        <Card title={lost === "trying" ? "Reconnecting…" : "Not connected"}>
          <p>{lost === "trying" ? "Looking for the host's phone. Your seat is saved." : view.problem}</p>
          {lost === "stopped" && (
            <button type="button" onClick={() => room.tryAgain()} className={mainButton}>
              Try again
            </button>
          )}
        </Card>
      )}
      <Seats room={room} view={view} onAdd={() => setAdding(true)} />
      {state.stage === "picking" ? (
        <>
          <WhoPlays room={room} view={view} />
          <Picking room={room} view={view} />
        </>
      ) : hosting ? (
        <Card title="Pick a game">
          {Object.values(GAMES).map(({ rules }) => (
            <MenuItemRow key={rules.id} iconSrc={rules.icon} name={rules.name} description={rules.about} onClick={() => room.pickGame(rules.id)} />
          ))}
        </Card>
      ) : (
        <Card>
          <p role="status" className="text-center font-rounded text-xl font-bold">
            Waiting for host
          </p>
        </Card>
      )}
      {hosting && <Code room={room} view={view} />}
      <button type="button" onClick={() => setLeaving(true)} className={sideButton}>
        Leave
      </button>
      {adding && <AddVillager room={room} view={view} onClosed={() => setAdding(false)} />}
      {leaving && (
        <LeaveRoom
          hosting={hosting}
          onCancel={() => setLeaving(false)}
          onLeave={() => {
            leaveRoom(farmer);
            onBack();
          }}
        />
      )}
      {Game && (
        <Game room={room} view={view} onDone={() => setSeen(state.moves)} />
      )}
    </div>
  );
}
