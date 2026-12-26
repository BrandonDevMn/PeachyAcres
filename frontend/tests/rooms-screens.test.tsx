import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useState } from "react";
import { LolaScreen } from "../src/components/CasinoScreens";
import RoomScreen from "../src/components/rooms/RoomScreen";
import { cameFromRoom, closeRoom, leaveRoom, useRoomNews } from "../src/rooms/live";
import { person } from "./helpers/pretendPhones";

// Covers docs/design/rooms.md: the Rooms tab and the room's page, on the real server calls and a pretend WebRTC.

let calls: string[];
let answer: (call: string, body: Record<string, unknown>) => Response;
const refuse = (status: number, code: string, message: string) => Response.json({ error: { code, message } }, { status });
const HOST = { seat: "h", ...person("Hal") };
const VIEW = { room: { code: "ABC234", seat: "s1", host: HOST } };

/** A connection that opens at once, and what the host's phone would say on it. */
class PretendConnection extends EventTarget {
  static said: ((text: string) => void)[] = [];
  iceGatheringState = "complete";
  connectionState = "new";
  localDescription = { sdp: "my details" };
  channel = { readyState: "connecting", send: vi.fn(), onopen: null as null | (() => void), onmessage: null as null | ((e: { data: string }) => void), onclose: null };
  createDataChannel = () => this.channel;
  createOffer = async () => ({});
  setLocalDescription = async () => {};
  setRemoteDescription = async () => {
    this.channel.readyState = "open";
    this.channel.onopen?.();
    PretendConnection.said.push((text) => this.channel.onmessage?.({ data: text }));
  };
  close = () => {};
}

function Pages() {
  const [page, go] = useState("lola");
  return page === "room" ? <RoomScreen farmer="Ana" onBack={() => go("lola")} /> : <LolaScreen me={person("Ana")} onGo={go} />;
}

beforeEach(() => {
  localStorage.clear();
  PretendConnection.said = [];
  calls = [];
  answer = () => Response.json(VIEW, { status: 201 });
  vi.stubGlobal("RTCPeerConnection", PretendConnection);
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const call = `${init?.method ?? "GET"} ${url.replace("/api/v1/me/room", "")}`.trim();
      calls.push(call);
      return answer(call, init?.body ? JSON.parse(String(init.body)) : {});
    }),
  );
});
afterEach(() => {
  leaveRoom("Ana");
  cameFromRoom();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
const click = (name: string | RegExp) => userEvent.click(screen.getByRole("button", { name }));
async function create() {
  render(<Pages />);
  await userEvent.click(screen.getByRole("tab", { name: "Rooms" }));
  await click("Create a room");
}
const add = async (name: string) => {
  await click("Add villager");
  await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name }));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
};
const players = () => within(screen.getByRole("list", { name: "Players" })).getAllByRole("listitem").map((l) => l.textContent);

describe("CASINO-20, ROOM-1, ROOM-2: the Rooms tab", () => {
  it("is on Lola's page, free, and opening it asks the server nothing", async () => {
    render(<Pages />);
    expect(screen.getAllByRole("tab").map((t) => t.textContent)).toEqual(["Games", "Rooms", "Talk"]);
    await userEvent.click(screen.getByRole("tab", { name: "Rooms" }));
    expect(screen.getByText(/Free, just for fun/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Join" })).toBeDisabled();
    expect(calls).toEqual([]);
  });
});

describe("ROOM-3, ROOM-4, ROOM-8, ROOM-10: a room of one's own", () => {
  it("villagers join, balls are picked, a game starts, and the server hears nothing of it", async () => {
    await create();
    expect(players()).toEqual(["AnaHost · You"]);
    expect(within(screen.getByRole("list", { name: "Players" })).getAllByTestId("avatar-head")).toHaveLength(1);
    await add("Lola Stakes");
    expect(players()[1]).toContain("Lola StakesVillager");
    await click(/Golf/);
    await click("Peach");
    expect(screen.getByRole("button", { name: "Peach, yours" })).toBeInTheDocument();
    // On to Lola by itself.
    expect(screen.getByRole("button", { name: "Lola Stakes" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Peach, yours" })).toBeDisabled();
    await click("Lemon");
    expect(screen.getByRole("button", { name: "Lemon, Lola Stakes" })).toBeInTheDocument();
    await click("Start");
    expect(await screen.findByTestId("golf")).toBeInTheDocument();
    expect(calls).toEqual([]);
  });
  it("Start waits for a second player, and another game can be picked", async () => {
    await create();
    await click(/Golf/);
    expect(screen.getByRole("button", { name: "Start" })).toBeDisabled();
    expect(screen.getByText(/it takes 2 to play/)).toBeInTheDocument();
    await click("Another game");
    expect(screen.getByText("Pick a game")).toBeInTheDocument();
  });
  it("back on Lola's page the tab opens by itself with who's in the room, and Leave asks first", async () => {
    await create();
    await add("Gill Netter");
    await click("Kick Gill Netter");
    expect(players()).toHaveLength(1);
    document.body.innerHTML = "";
    render(<Pages />);
    expect(screen.getByRole("tab", { name: "Rooms" })).toHaveAttribute("aria-selected", "true");
    expect(within(screen.getByRole("list", { name: "In your room" })).getByText("Ana")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Create a room" })).toBeNull();
    await click("Go back");
    await click("Leave");
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Stay" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await click("Leave");
    expect(screen.getByText("You're the host, so it closes for everyone.")).toBeInTheDocument();
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Leave" }));
    expect(await screen.findByRole("button", { name: "Create a room" })).toBeInTheDocument();
  });
  it("leaves from the tab too", async () => {
    await create();
    document.body.innerHTML = "";
    render(<Pages />);
    await click("Leave");
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Leave" }));
    expect(await screen.findByRole("button", { name: "Create a room" })).toBeInTheDocument();
  });
});

describe("ROOM-24: who plays", () => {
  const rows = () => within(screen.getByRole("list", { name: "Who plays" })).getAllByRole("button").map((b) => b.getAttribute("aria-label"));
  it("isn't asked while the game takes everyone", async () => {
    await create();
    await add("Lola Stakes");
    await click(/Chess/);
    expect(screen.queryByText("Who plays")).toBeNull();
    await click("White");
    await click("Black");
    expect(screen.getByRole("button", { name: "Black, Lola Stakes" })).toBeInTheDocument();
  });
  it("the host swaps players, and may only watch", async () => {
    await create();
    await add("Lola Stakes");
    await add("Gill Netter");
    await click(/Chess/);
    expect(rows()).toEqual(["You: playing", "Lola Stakes: playing", "Gill Netter: watching"]);
    expect(screen.getByRole("button", { name: "Gill Netter: watching" })).toBeDisabled();
    await click("You: playing");
    expect(screen.getByText("Pick 1 more to play.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Start" })).toBeDisabled();
    await click("Gill Netter: watching");
    await click("Start");
    expect(await screen.findByTestId("chess")).toHaveTextContent("Watching");
  });
  it("carrom with four asks 1 v 1 or 2 v 2", async () => {
    await create();
    for (const name of ["Lola Stakes", "Gill Netter", "Rocky Rhodes"]) await add(name);
    await click(/Carrom/);
    expect(screen.getByRole("button", { name: "2 v 2" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Star" })).toBeInTheDocument();
    await click("1 v 1");
    expect(screen.queryByRole("button", { name: "Star" })).toBeNull();
    expect(rows().filter((r) => r!.endsWith("playing"))).toHaveLength(2);
  });
});

describe("ROOM-11: Show code", () => {
  it("is the first call, and shows the code", async () => {
    await create();
    await click("Show code");
    expect(await screen.findByLabelText("Room code")).toHaveTextContent("ABC234");
    expect(calls).toEqual(["POST"]);
  });
  it("ROOM-3: in a room on another phone, it says so and offers to leave that one", async () => {
    await create();
    answer = () => refuse(409, "already_in_room", "You're already in a room. Leave it first.");
    await click("Show code");
    expect(await screen.findByRole("alert")).toHaveTextContent("You're already in a room. Leave it first.");
    answer = (call) => (call === "DELETE" ? new Response(null, { status: 204 }) : Response.json(VIEW, { status: 201 }));
    await click("Leave the other room");
    expect(await screen.findByLabelText("Room code")).toBeInTheDocument();
  });
});

describe("ROOM-12, ROOM-14: joining", () => {
  const type = async () => {
    render(<Pages />);
    await userEvent.click(screen.getByRole("tab", { name: "Rooms" }));
    await userEvent.type(screen.getByLabelText("Their code"), "abc234");
    await click("Join");
  };
  it("a refusal is shown in the server's words; one about another room can be left", async () => {
    answer = () => refuse(409, "version_mismatch", "Your Peachy Acres is out of date. Close it and open it again, then join.");
    await type();
    expect(await screen.findByRole("alert")).toHaveTextContent("Your Peachy Acres is out of date. Close it and open it again, then join.");
    answer = () => refuse(409, "already_in_room", "You're already in a room. Leave it first.");
    await click("Join");
    await screen.findByRole("button", { name: "Leave that room" });
    answer = () => new Response(null, { status: 204 });
    await click("Leave that room");
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
  });
  it("connects, waits for the host, follows them into picking, and hears when it's over", async () => {
    answer = (call) => (call === "GET /answer" ? Response.json({ answer: "their details" }) : call.startsWith("DELETE") ? new Response(null, { status: 204 }) : Response.json(VIEW, { status: 201 }));
    await type();
    expect(await screen.findByText("Waiting for host", {}, { timeout: 5000 })).toBeInTheDocument();
    const say = (m: object) => act(async () => PretendConnection.said[0]!(JSON.stringify(m)));
    const seat = (id: string, name: string) => ({ ...person(name), id, villager: null, away: false });
    const state = { host: "h", seats: [seat("h", "Hal"), seat("s1", "Ana")], game: null, stage: "room", picks: {}, playing: ["h", "s1"], size: 2, play: null, last: null, moves: 0 };
    await say({ t: "state", state, seconds: 0 });
    expect(players()).toEqual(["HalHost", "AnaYou"]);
    expect(screen.queryByRole("button", { name: /Kick|Add villager|Show code/ })).toBeNull();
    await say({ t: "state", state: { ...state, game: "golf", stage: "picking", picks: { h: "peach" } }, seconds: 0 });
    expect(screen.getByRole("button", { name: "Peach, Hal" })).toBeDisabled();
    expect(screen.getByRole("status")).toHaveTextContent("Waiting for host");
    await say({ t: "closed" });
    expect(screen.getByText("The host closed the room.")).toBeInTheDocument();
    await click("Back to Rooms");
    expect(screen.getByRole("tab", { name: "Rooms" })).toBeInTheDocument();
  }, 15_000);
});

describe("ROOM-23: elsewhere in the game", () => {
  it("a toast says when the room picks a game and when it starts", async () => {
    await create();
    await add("Lola Stakes");
    const toast = vi.fn();
    const News = () => (useRoomNews("Ana", false, toast), null);
    render(<News />);
    await click(/Golf/);
    expect(toast).toHaveBeenLastCalledWith(expect.objectContaining({ text: "Your room is getting ready for Golf" }));
    await click("Start");
    expect(toast).toHaveBeenLastCalledWith(expect.objectContaining({ text: "Golf has started in your room" }));
    closeRoom("Ana");
  });
});
