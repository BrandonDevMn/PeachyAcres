import { BUILD_INFO } from "@shared/build-info";
import type { ApiErrorBody, RoomAnswerResponse, RoomBuild, RoomResponse, RoomSeatsResponse, RoomView } from "@shared/types";
import { apiFetch } from "../api";

// The few calls a room makes, docs/design/rooms.md: only for phones to find each other.

/** The server said no, in words for the player. */
export class RoomRefusal extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "RoomRefusal";
  }
}

async function send(method: string, path = "", body?: unknown): Promise<Response> {
  const res = await apiFetch(`/me/room${path}`, { method, ...(body !== undefined && { headers: { "content-type": "application/json" }, body: JSON.stringify(body) }) });
  if (res.ok) return res;
  const error = ((await res.json().catch(() => null)) as ApiErrorBody | null)?.error;
  if (error && res.status < 500) throw new RoomRefusal(error.code, error.message);
  throw new Error(`Room failed: ${res.status}`);
}
const room = async (res: Promise<Response>): Promise<RoomView> => ((await (await res).json()) as RoomResponse).room;
const done = async (res: Promise<Response>): Promise<void> => void (await res);

export const thisBuild = (): RoomBuild => ({ commit: BUILD_INFO.commit, time: BUILD_INFO.time });

export const roomApi = {
  create: () => room(send("POST", "", { build: thisBuild() })),
  letIn: (open: boolean) => room(send("PUT", "", { build: thisBuild(), open })),
  leave: () => done(send("DELETE")),
  join: (code: string, offer: string) => room(send("POST", "/joins", { code, offer, build: thisBuild() })),
  offerAgain: (offer: string) => room(send("PUT", "/offer", { offer, build: thisBuild() })),
  forgetOffer: () => done(send("DELETE", "/offer")),
  answer: async () => ((await (await send("GET", "/answer")).json()) as RoomAnswerResponse).answer,
  seats: async () => (await (await send("GET", "/seats")).json()) as RoomSeatsResponse,
  reply: (seat: string, answer: string) => done(send("POST", "/answers", { seat, answer })),
  kick: (seat: string) => done(send("POST", "/kicks", { seat })),
};
export type RoomApi = typeof roomApi;
