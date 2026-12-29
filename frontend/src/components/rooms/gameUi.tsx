import { type ReactNode, useEffect, useState } from "react";
import type { Room, Seat } from "../../rooms/room";
import AvatarHead from "../AvatarHead";
import { mainButton, sideButton } from "./ui";

// What the live games' screens share, docs/design/rooms.md.

/** Someone's portrait, with what they picked in its corner. */
export function Portrait({ seat, badge, className = "" }: { seat: Seat; badge?: string; className?: string }) {
  return (
    <span className={`relative inline-block ${className}`}>
      <AvatarHead avatar={seat.avatar} armor={seat.armor} className={`h-full w-full rounded-xl ${seat.away ? "opacity-40" : ""}`} />
      {badge && <img src={badge} alt="" className="absolute -bottom-1 -right-1 h-1/2 w-1/2 rounded-full ring-2 ring-white" />}
    </span>
  );
}

/** What a game calls someone: villagers by their first name. */
export const shortName = (seat: Seat, me: string): string => (seat.id === me ? "You" : seat.villager ? seat.userName.split(" ")[0]! : seat.userName);

export const Panel = ({ title, children }: { title: string; children: ReactNode }) => (
  <div className="absolute inset-0 z-[600] flex items-center justify-center bg-black/35 px-5">
    <section aria-label={title} className="max-h-[85%] w-full max-w-[400px] overflow-y-auto rounded-2xl bg-card p-5 text-center text-bark shadow-lg">
      <h2 className="font-rounded text-2xl font-bold text-peach-600">{title}</h2>
      {children}
    </section>
  </div>
);

/** ROOM-10: leaving asks first, and says what it does. */
export const AskToLeave = ({ room, hosting, onStay, rest = "The others play on." }: { room: Room; hosting: boolean; onStay: () => void; /** What a friend's leaving does to the game. */ rest?: string }) => (
  <Panel title="Leave the game?">
    <p className="mt-2">{hosting ? "You're the host: the game ends and the room closes for everyone." : `You leave the room too. ${rest}`}</p>
    <div className="mt-5 flex flex-col gap-2">
      <button type="button" onClick={onStay} className={mainButton}>
        Keep playing
      </button>
      <button type="button" onClick={() => room.leave()} className={sideButton}>
        Leave
      </button>
    </div>
  </Panel>
);

export const LeaveButton = ({ onClick }: { onClick: () => void }) => (
  <button type="button" onClick={onClick} className="min-h-11 rounded-xl bg-card px-4 font-semibold text-peach-600 shadow-sm active:bg-peach-100">
    Leave
  </button>
);

/** What's left of a turn. */
export function Clock({ clock, seconds }: { clock: { from: number; until: number } | null; seconds: number }) {
  const [, tick] = useState(0);
  useEffect(() => {
    if (!clock) return;
    const timer = window.setInterval(() => tick((n) => n + 1), 250);
    return () => window.clearInterval(timer);
  }, [clock]);
  const left = clock ? Math.min(seconds, Math.max(0, Math.ceil((clock.until - Date.now()) / 1000))) : seconds;
  return (
    <span role="timer" aria-label={`${left} seconds left`} className={`tabular-nums ${clock ? "" : "opacity-0"} ${left <= 5 ? "text-red-700" : ""}`}>
      {left}s
    </span>
  );
}
