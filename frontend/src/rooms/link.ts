// A direct connection between two phones, docs/design/rooms.md (ROOM-14): WebRTC, with nothing in between. The friend's phone offers and
// the host's answers; the server carries those two texts once. Everything else in a room only knows `Link`, so tests use pretend ones,
// and a relay could be added here.

export interface Link {
  send(text: string): void;
  /** ROOM-28: for what is old a moment later. It may get lost, and never holds up the rest. */
  quick(text: string): void;
  close(): void;
  /** Set once by whoever uses it. */
  onText: (text: string) => void;
  onClosed: () => void;
}
export interface Offered {
  offer: string;
  /** With the other phone's answer: the connection, once it's open. */
  finish(answer: string): Promise<Link>;
  cancel(): void;
}
export interface Connector {
  offer(): Promise<Offered>;
  answer(offer: string): Promise<{ answer: string; link: Promise<Link>; cancel(): void }>;
}

/** Tells a phone its own address on the internet. Cloudflare's, free, and it never sees the game. */
export const STUN = "stun:stun.cloudflare.com:3478";
/** The addresses found by then are enough. */
export const GATHER_MS = 2500;

const connection = () => new RTCPeerConnection({ iceServers: [{ urls: STUN }] });

/** The connection's own description, once it knows how it can be reached. */
async function described(pc: RTCPeerConnection): Promise<string> {
  if (pc.iceGatheringState !== "complete") {
    await new Promise<void>((resolve) => {
      const timer = window.setTimeout(resolve, GATHER_MS);
      pc.addEventListener("icegatheringstatechange", () => {
        if (pc.iceGatheringState !== "complete") return;
        window.clearTimeout(timer);
        resolve();
      });
    });
  }
  return pc.localDescription!.sdp;
}

/** Both ends know this one by its number, so nobody has to announce it. */
const QUICK_ID = 10;

/** Resolves when the channel opens; whoever waits decides for how long. */
function linkOver(pc: RTCPeerConnection, channel: RTCDataChannel): Promise<Link> {
  const quick = pc.createDataChannel("quick", { negotiated: true, id: QUICK_ID, ordered: false, maxRetransmits: 0 });
  const link: Link = {
    send: (text) => {
      if (channel.readyState === "open") channel.send(text);
    },
    quick: (text) => {
      // Behind already: the next one is newer.
      if (quick.readyState === "open" && quick.bufferedAmount === 0) quick.send(text);
    },
    close: () => pc.close(),
    onText: () => {},
    onClosed: () => {},
  };
  // A text can come before anyone listens: it waits.
  const early: string[] = [];
  let listener: ((text: string) => void) | null = null;
  Object.defineProperty(link, "onText", {
    get: () => listener ?? (() => {}),
    set: (next: (text: string) => void) => {
      listener = next;
      for (const text of early.splice(0)) next(text);
    },
  });
  channel.onmessage = (e) => (listener ? listener(String(e.data)) : void early.push(String(e.data)));
  quick.onmessage = (e) => listener?.(String(e.data));
  let closed = false;
  const over = () => {
    if (closed) return;
    closed = true;
    link.onClosed();
  };
  channel.onclose = over;
  pc.addEventListener("connectionstatechange", () => (pc.connectionState === "failed" || pc.connectionState === "closed") && over());
  return new Promise((resolve) => {
    if (channel.readyState === "open") resolve(link);
    else channel.onopen = () => resolve(link);
  });
}

export const webRtc: Connector = {
  async offer() {
    const pc = connection();
    const link = linkOver(pc, pc.createDataChannel("room"));
    await pc.setLocalDescription(await pc.createOffer());
    return {
      offer: await described(pc),
      finish: async (sdp) => {
        await pc.setRemoteDescription({ type: "answer", sdp });
        return link;
      },
      cancel: () => pc.close(),
    };
  },
  async answer(sdp) {
    const pc = connection();
    const link = new Promise<Link>((resolve) => {
      pc.ondatachannel = (e) => void linkOver(pc, e.channel).then(resolve);
    });
    await pc.setRemoteDescription({ type: "offer", sdp });
    await pc.setLocalDescription(await pc.createAnswer());
    return { answer: await described(pc), link, cancel: () => pc.close() };
  },
};
