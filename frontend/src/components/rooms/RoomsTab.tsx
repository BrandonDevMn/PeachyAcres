import { balance } from "@shared/balance";
import { useState } from "react";
import { RoomRefusal } from "../../rooms/api";
import { createRoom, enterRoom, joinRoom, leaveElsewhere, leaveRoom, useRoom } from "../../rooms/live";
import { type Person, savedRoom } from "../../rooms/room";
import AvatarHead from "../AvatarHead";
import ConfirmDialog from "../ConfirmDialog";
import { Card, Problem, mainButton, sideButton } from "./ui";

// Lola's Rooms tab, docs/design/rooms.md (ROOM-1 to ROOM-3, ROOM-12, ROOM-17). It asks the server nothing until someone joins.

export default function RoomsTab({ me, onEnter }: { me: Person; onEnter: () => void }) {
  const now = useRoom(me.userName);
  const [code, setCode] = useState("");
  const [joining, setJoining] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [elsewhere, setElsewhere] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [, look] = useState(0);
  const state = now ? (now.view.over ? null : now.view.state) : (savedRoom(me.userName)?.state ?? null);

  const join = async () => {
    setJoining(true);
    setProblem(null);
    setElsewhere(false);
    try {
      await joinRoom(me, code);
      onEnter();
    } catch (e) {
      setProblem((e as Error).message);
      setElsewhere(e instanceof RoomRefusal && e.code === "already_in_room");
      setJoining(false);
    }
  };
  if (state) {
    return (
      <Card title="You're in a room">
        <ul aria-label="In your room" className="flex flex-wrap gap-3">
          {state.seats.map((s) => (
            <li key={s.id} className="flex w-16 flex-col items-center gap-1 text-center text-xs font-semibold">
              <AvatarHead avatar={s.avatar} armor={s.armor} className="h-12 w-12 rounded-xl" />
              <span className="w-full truncate">{s.userName}</span>
            </li>
          ))}
        </ul>
        <button
          type="button"
          onClick={() => {
            enterRoom(me.userName);
            onEnter();
          }}
          className={mainButton}
        >
          Go back
        </button>
        <button type="button" onClick={() => setLeaving(true)} className={sideButton}>
          Leave
        </button>
        {leaving && (
          <LeaveRoom
            hosting={state.host === (now?.view.me ?? savedRoom(me.userName)?.me)}
            onCancel={() => setLeaving(false)}
            onLeave={() => {
              leaveRoom(me.userName);
              setLeaving(false);
              look((n) => n + 1);
            }}
          />
        )}
      </Card>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      <Card title="Play together">
        <p>Free, just for fun. Play with friends, people from town, or both.</p>
        <button
          type="button"
          disabled={joining}
          onClick={() => {
            createRoom(me);
            onEnter();
          }}
          className={mainButton}
        >
          Create a room
        </button>
      </Card>
      <Card title="Join a friend's room">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void join();
          }}
          className="flex flex-col gap-3"
        >
          <label className="flex flex-col gap-1 text-sm font-semibold">
            Their code
            <input
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              maxLength={balance.rooms.codeLength + 2}
              autoCapitalize="characters"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              className="min-h-12 rounded-xl border-2 border-peach-200 bg-white px-3 text-center text-2xl font-bold tracking-[0.3em]"
            />
          </label>
          <button type="submit" disabled={joining || code.replace(/[^A-Z0-9]/g, "").length !== balance.rooms.codeLength} className={mainButton}>
            {joining ? "Finding your friend…" : "Join"}
          </button>
        </form>
        <Problem>{problem}</Problem>
        {elsewhere && (
          <button
            type="button"
            onClick={() =>
              void leaveElsewhere()
                .then(() => (setElsewhere(false), setProblem(null)))
                .catch(() => setProblem("Couldn't reach Peachy Acres. Try again."))
            }
            className={sideButton}
          >
            Leave that room
          </button>
        )}
      </Card>
    </div>
  );
}

/** ROOM-10: asks first. */
export function LeaveRoom({ hosting, onLeave, onCancel }: { hosting: boolean; onLeave: () => void; onCancel: () => void }) {
  return (
    <ConfirmDialog
      title="Leave the room?"
      text={hosting ? "You're the host, so it closes for everyone." : "The others stay."}
      confirmLabel="Leave"
      cancelLabel="Stay"
      onConfirm={onLeave}
      onCancel={onCancel}
    />
  );
}
