import { afterEach, describe, expect, it, vi } from "vitest";
import { GATHER_MS, type Link, STUN, webRtc } from "../src/rooms/link";
import { GAMES } from "../src/rooms/games";
import { offersOf } from "../src/rooms/room";
import { balance } from "@shared/balance";

// Covers docs/design/rooms.md ROOM-14 (the WebRTC side) and ROOM-22.

class Pc extends EventTarget {
  static made: Pc[] = [];
  iceGatheringState = "gathering";
  connectionState = "new";
  localDescription = { sdp: "details" };
  ondatachannel: ((e: { channel: unknown }) => void) | null = null;
  channel = { readyState: "connecting", send: vi.fn(), onopen: null as null | (() => void), onmessage: null as null | ((e: { data: string }) => void), onclose: null as null | (() => void) };
  setRemoteDescription = vi.fn(async () => {});
  setLocalDescription = async () => {};
  createOffer = async () => ({});
  createAnswer = async () => ({});
  quick = { readyState: "connecting", bufferedAmount: 0, send: vi.fn(), onmessage: null as null | ((e: { data: string }) => void) };
  createDataChannel = vi.fn((label: string, _options?: unknown) => (label === "quick" ? this.quick : this.channel));
  close = vi.fn();
  constructor(readonly config: { iceServers: { urls: string }[] }) {
    super();
    Pc.made.push(this);
  }
  open() {
    this.channel.readyState = "open";
    this.channel.onopen?.();
  }
}
const made = () => Pc.made.at(-1)!;
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("ROOM-14: a direct connection", () => {
  it("the friend offers once it knows its addresses, and talks when it opens", async () => {
    vi.stubGlobal("RTCPeerConnection", Pc);
    const offering = webRtc.offer();
    await Promise.resolve();
    made().iceGatheringState = "complete";
    await vi.waitFor(async () => {
      made().dispatchEvent(new Event("icegatheringstatechange"));
      expect((await Promise.race([offering, Promise.resolve(null)]))?.offer).toBe("details");
    });
    const { finish, cancel } = await offering;
    expect(made().config.iceServers).toEqual([{ urls: STUN }]);
    const linking = finish("theirs");
    made().open();
    made().channel.onmessage!({ data: "early" }); // before anyone listens
    const link: Link = await linking;
    const heard: string[] = [];
    link.onText = (t) => heard.push(t);
    made().channel.onmessage!({ data: "later" });
    expect(heard).toEqual(["early", "later"]);
    link.send("hello");
    // ROOM-28: what is old a moment later goes beside the rest, never again and never in a queue.
    expect(made().createDataChannel).toHaveBeenCalledWith("quick", { negotiated: true, id: 10, ordered: false, maxRetransmits: 0 });
    link.quick("too soon");
    made().quick.readyState = "open";
    link.quick("here");
    made().quick.bufferedAmount = 9;
    link.quick("behind");
    expect(made().quick.send.mock.calls).toEqual([["here"]]);
    made().quick.onmessage!({ data: "there" });
    expect(heard.pop()).toBe("there");
    expect(made().channel.send).toHaveBeenCalledWith("hello");
    const closed = vi.fn();
    link.onClosed = closed;
    made().connectionState = "failed";
    made().dispatchEvent(new Event("connectionstatechange"));
    made().channel.onclose!();
    expect(closed).toHaveBeenCalledTimes(1);
    made().channel.readyState = "closed";
    link.send("nobody");
    expect(made().channel.send).toHaveBeenCalledTimes(1);
    cancel();
    link.close();
    expect(made().close).toHaveBeenCalledTimes(2);
  });
  it("the host answers, with the addresses it has when time is up", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("RTCPeerConnection", Pc);
    const answering = webRtc.answer("theirs");
    await vi.advanceTimersByTimeAsync(GATHER_MS);
    const { answer, link, cancel } = await answering;
    expect(answer).toBe("details");
    made().ondatachannel!({ channel: made().channel });
    made().open();
    expect(await link).toBeDefined();
    cancel();
    expect(made().close).toHaveBeenCalled();
  });
});

describe("ROOM-22: games", () => {
  it("each has a pick for everyone who can play it, all different", () => {
    for (const { rules } of Object.values(GAMES)) {
      expect(Math.max(...rules.players)).toBeLessThanOrEqual(balance.rooms.maxPlayers);
      expect(rules.players[0]).toBeGreaterThanOrEqual(balance.rooms.minPlayers);
      for (const n of rules.players) {
        const ids = offersOf(rules, n).map((o) => o.id);
        expect(new Set(ids).size).toBe(ids.length);
        expect(ids.length).toBeGreaterThanOrEqual(n);
      }
    }
  });
});
