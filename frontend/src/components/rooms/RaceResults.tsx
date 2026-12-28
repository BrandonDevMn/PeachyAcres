import { useState } from "react";
import type { GameScreenProps } from "../../rooms/games";
import { type RacePlay, clockText, placeText, placesOf } from "../../rooms/race";
import { AskToLeave, LeaveButton, Panel, Portrait, shortName } from "./gameUi";
import { mainButton } from "./ui";

// The end of a race (CART-17, DASH-22): places and times, and for whoever finished early, who is still on the way.

export default function RaceResults({ room, view, onDone, play, farOf, faceOf }: GameScreenProps & { play: RacePlay; /** While it goes on. */ farOf: (seat: string) => number; faceOf: (seat: string) => string }) {
  const { state, me, hosting, lost } = view;
  const over = state.play === null;
  const [asking, setAsking] = useState(false);
  const places = placesOf(play, over ? undefined : farOf);
  const mine = places.find((p) => p.seat === me);
  const title = !mine || mine.ms === null ? (over ? "Time's up" : "Finished!") : mine.place === 1 ? "You won!" : `You came ${placeText(mine.place)}`;
  return (
    <Panel title={title}>
      <ol aria-label="Results" className="mt-3 flex flex-col gap-1.5 text-left">
        {places.map(({ seat, place, ms }) => {
          const who = state.seats.find((s) => s.id === seat);
          return (
            <li key={seat} className={`flex items-center gap-3 rounded-xl px-2 py-1 ${seat === me ? "bg-peach-100" : ""}`}>
              <span className="w-5 text-center font-bold tabular-nums">{ms === null && !over ? "" : place}</span>
              {who ? <Portrait seat={who} badge={faceOf(seat)} className="h-9 w-9 shrink-0" /> : <img src={faceOf(seat)} alt="" className="h-9 w-9 shrink-0" />}
              <span className="min-w-0 flex-1 truncate font-semibold">{who ? shortName(who, me) : "Left"}</span>
              <span className="text-sm tabular-nums">{ms !== null ? clockText(ms) : over ? "Didn't finish" : "Racing"}</span>
            </li>
          );
        })}
      </ol>
      {over ? (
        <button type="button" onClick={onDone} className={`${mainButton} mt-4`}>
          Back to the room
        </button>
      ) : (
        <>
          <p className="mt-4 text-sm">{lost ? "Reconnecting to the host's phone…" : "Waiting for the others."}</p>
          <div className="mt-2">
            <LeaveButton onClick={() => setAsking(true)} />
          </div>
          {asking && <AskToLeave room={room} hosting={hosting} onStay={() => setAsking(false)} rest="The others race on." />}
        </>
      )}
    </Panel>
  );
}
