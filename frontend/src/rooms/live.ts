import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import type { Toast } from "../components/Toasts";
import { roomApi } from "./api";
import { GAMES } from "./games";
import { webRtc } from "./link";
import { type Person, Room, type RoomDeps, type RoomView, savedRoom } from "./room";

// The one room this phone is in, docs/design/rooms.md (ROOM-3). It lives here and not on a page, so the player can look around the game
// without dropping out of it.

const deps: RoomDeps = { api: roomApi, connector: webRtc, games: Object.fromEntries(Object.entries(GAMES).map(([id, g]) => [id, g.rules])), random: Math.random };
let live: { farmer: string; room: Room } | null = null;
const listeners = new Set<() => void>();
const changed = () => {
  for (const l of [...listeners]) l();
};

function set(next: typeof live): void {
  live = next;
  changed();
}
const roomOf = (farmer: string): Room | null => (live?.farmer === farmer ? live.room : null);

/** Another farmer's room waits on the phone while this one plays. */
function makeWay(farmer: string): void {
  if (live && live.farmer !== farmer) {
    live.room.pause();
    set(null);
  }
}
export function createRoom(me: Person): void {
  makeWay(me.userName);
  set({ farmer: me.userName, room: Room.create(deps, me) });
}
/** Throws with words for the player. */
export async function joinRoom(me: Person, code: string): Promise<void> {
  makeWay(me.userName);
  const room = await Room.join(deps, me, code);
  set({ farmer: me.userName, room });
}
/** ROOM-17: into the room this phone remembers, if it isn't running already. */
export function enterRoom(farmer: string): void {
  makeWay(farmer);
  if (roomOf(farmer)) return;
  const room = Room.resume(deps, farmer);
  if (room) set({ farmer, room });
}
let backToRooms = false;
/** Lola's page opens on Rooms right after a room, though they're in none now. */
export function cameFromRoom(): boolean {
  const came = backToRooms;
  backToRooms = false;
  return came;
}
/** The room is over and that has been read. */
export function closeRoom(farmer: string): void {
  backToRooms = true;
  if (roomOf(farmer)) set(null);
}
/** ROOM-10: out of the room, running or only remembered. */
export function leaveRoom(farmer: string): void {
  enterRoom(farmer);
  roomOf(farmer)?.leave();
  closeRoom(farmer);
}
/** Out of a room joined on another phone (ROOM-3). */
export const leaveElsewhere = (): Promise<void> => roomApi.leave();

const never = () => () => {};
export function useRoom(farmer: string): { room: Room; view: RoomView } | null {
  const room = useSyncExternalStore(
    useCallback((l) => (listeners.add(l), () => void listeners.delete(l)), []),
    () => roomOf(farmer),
  );
  const view = useSyncExternalStore(room?.subscribe ?? never, () => room?.get() ?? null);
  return room && view ? { room, view } : null;
}
/** ROOM-3: is this farmer in a room, running or remembered? Asks nobody. */
export function useRoomHere(farmer: string): boolean {
  const now = useRoom(farmer);
  return now ? !now.view.over : savedRoom(farmer) !== null;
}

/** ROOM-23: elsewhere in the game, a toast says when the room needs them. */
export function useRoomNews(farmer: string | null, there: boolean, onToast: (toast: Toast) => void): void {
  const now = useRoom(farmer ?? "");
  const stage = now && !now.view.over ? now.view.state.stage : null;
  const [told, setTold] = useState(stage);
  useEffect(() => {
    if (stage === told) return;
    setTold(stage);
    const game = now?.room.game;
    if (there || !game || !stage || stage === "room") return;
    onToast({ icon: game.icon, text: stage === "picking" ? `Your room is getting ready for ${game.name}` : `${game.name} has started in your room` });
  }, [stage, told, there, now, onToast]);
}
