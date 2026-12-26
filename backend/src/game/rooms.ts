import { balance } from "../shared/balance";
import type { RoomBuild } from "../shared/types";
import type { RandomInt } from "./character";
import { LETTERS } from "./guilds";

// Room codes and versions, docs/design/rooms.md. Pure: no I/O.

const LENGTH = balance.rooms.codeLength;

export const roomCode = (randomInt: RandomInt): string => Array.from({ length: LENGTH }, () => LETTERS[randomInt(LETTERS.length)]!).join("");

/** What a player typed or pasted, as stored; null if it can't be a code. */
export function readRoomCode(typed: unknown): string | null {
  if (typeof typed !== "string") return null;
  const code = typed.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return code.length === LENGTH ? code : null;
}

/** ROOM-12, the user's choice: the whole version has to match. What to tell the one joining, or null when it does. */
export function versionProblem(host: RoomBuild, friend: RoomBuild): string | null {
  if (host.commit === friend.commit) return null;
  return (host.time ?? "") < (friend.time ?? "")
    ? "The host's Peachy Acres is out of date. Ask them to close it and open it again, then join."
    : "Your Peachy Acres is out of date. Close it and open it again, then join.";
}

/** A build as a phone sent it, or null when it isn't one. */
export function readBuild(value: unknown): RoomBuild | null {
  const b = value as Partial<RoomBuild> | null | undefined;
  if (!b || typeof b.commit !== "string" || !b.commit || b.commit.length > 40) return null;
  if (b.time !== null && (typeof b.time !== "string" || b.time.length > 40)) return null;
  return { commit: b.commit, time: b.time };
}
