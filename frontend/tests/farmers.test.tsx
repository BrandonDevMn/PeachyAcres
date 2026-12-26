import { DEFAULT_AVATAR } from "@shared/avatar";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Farmer } from "@shared/types";
import App from "../src/App";
import { restart } from "../src/pwa/restart";
import { openPlace } from "./helpers/nav";

// Covers docs/design/account.md: logging out and the farmers of a passkey (the app).

vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));
vi.mock("../src/pwa/restart", () => ({ restart: vi.fn() }));
vi.mock("@simplewebauthn/browser", () => ({
  browserSupportsWebAuthn: () => true,
  startAuthentication: vi.fn(async () => ({ id: "x" })),
  startRegistration: vi.fn(async () => ({ id: "x" })),
}));

const WREN: Farmer = { id: "f1", userName: "Wren", avatar: DEFAULT_AVATAR, armor: null, iconId: "fox", level: 5, farmName: "farmton", current: true };
const MOSS: Farmer = { id: "f2", userName: "Moss", avatar: DEFAULT_AVATAR, armor: null, iconId: "frog", level: 2, farmName: null, current: false };

function server({ farmers = [WREN, MOSS], signedIn = true, character = true, answers = {} as Record<string, () => Response> } = {}) {
  let session = signedIn;
  const calls: string[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const key = `${init?.method ?? "GET"} ${url.replace("/api/v1", "")}`;
      if (key !== "GET /me" && init?.method && init.method !== "GET") calls.push(`${key} ${init.body ?? ""}`.trim());
      if (answers[key]) return answers[key]();
      if (key === "GET /me") return session ? Response.json({ signedIn: true }) : Response.json({}, { status: 401 });
      if (key.startsWith("POST /auth/")) {
        if (key.endsWith("verify")) session = true;
        return Response.json({});
      }
      if (key === "GET /me/character") return Response.json({ character: character ? { userName: "Wren", iconId: "fox" } : null });
      if (key === "GET /me/character/name-suggestion") return Response.json({ userName: "Sunny Pip" });
      if (key === "GET /me/farm") return Response.json({ farm: { name: "farmton", iconId: "cottage" } });
      if (key === "GET /health") return Response.json({ ok: true, db: true });
      if (key === "GET /me/farmers") return Response.json({ farmers, max: 4 });
      if (key === "POST /me/farmers/switches" || key === "POST /me/farmers") return Response.json({ farmers, max: 4 });
      if (key === "DELETE /me/session") return new Response(null, { status: 204 });
      throw new Error(`unexpected ${key}`);
    }),
  );
  return calls;
}
async function inSettings(opts?: Parameters<typeof server>[0]) {
  const calls = server(opts);
  render(<App />);
  await screen.findByRole("heading", { name: "Todos" });
  await openPlace("Settings");
  return calls;
}
const tiles = async () => within(await screen.findByRole("list", { name: "Farmers" })).getAllByRole("button");

beforeEach(() => vi.mocked(restart).mockClear());

describe("ACCOUNT-18: Log out", () => {
  it("asks first; Keep playing stays", async () => {
    const calls = await inSettings();
    await userEvent.click(screen.getByRole("button", { name: "Log out" }));
    const sheet = screen.getByRole("dialog", { name: "Log out?" });
    expect(sheet).toHaveTextContent("Your farm stays saved. You'll need your Peachy Acres passkey to sign in again.");
    await userEvent.click(within(sheet).getByRole("button", { name: "Keep playing" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Log out?" })).not.toBeInTheDocument());
    expect(calls).toEqual([]);
  });

  it("ends the session and starts the game over; a failure goes offline", async () => {
    let fail = true;
    const calls = await inSettings({ answers: { "DELETE /me/session": () => new Response(null, { status: fail ? 500 : 204 }) } });
    const logOut = async () => {
      await userEvent.click(screen.getByRole("button", { name: "Log out" }));
      await userEvent.click(within(screen.getByRole("dialog", { name: "Log out?" })).getByRole("button", { name: "Log out" }));
    };
    await logOut();
    await userEvent.click(await screen.findByRole("button", { name: "Try again" }));
    expect(restart).not.toHaveBeenCalled();
    fail = false;
    await screen.findByRole("button", { name: "Log out" });
    await logOut();
    await waitFor(() => expect(restart).toHaveBeenCalledTimes(1));
    expect(calls).toEqual(["DELETE /me/session", "DELETE /me/session"]);
  });
});

describe("ACCOUNT-20: Switch farmer", () => {
  it("shows each farmer with the current one marked; another one reopens the game", async () => {
    const calls = await inSettings();
    await userEvent.click(screen.getByRole("button", { name: /Switch farmer/ }));
    expect(screen.getByRole("heading", { name: "Who's playing?" })).toBeInTheDocument();
    const [wren, moss, fresh] = await tiles();
    expect(wren).toHaveTextContent("WrenfarmtonPlaying now");
    expect(wren).toHaveAttribute("aria-current", "true");
    expect(within(wren!).getByTestId("avatar-head")).toBeInTheDocument(); // AVATAR-29
    expect(moss).toHaveTextContent("MossFarm not set up yetLevel 2");
    expect(fresh).toHaveTextContent("New farmer");
    await userEvent.click(moss!);
    await waitFor(() => expect(restart).toHaveBeenCalledTimes(1));
    expect(calls).toEqual(['POST /me/farmers/switches {"farmerId":"f2"}']);
  });

  it("the current one goes back to Settings", async () => {
    const calls = await inSettings();
    await userEvent.click(screen.getByRole("button", { name: /Switch farmer/ }));
    await userEvent.click((await tiles())[0]!);
    expect(screen.getByRole("heading", { name: "Settings" })).toBeInTheDocument();
    expect(calls).toEqual([]);
  });

  it("a failed read or switch goes offline", async () => {
    await inSettings({ answers: { "POST /me/farmers/switches": () => new Response(null, { status: 500 }) } });
    await userEvent.click(screen.getByRole("button", { name: /Switch farmer/ }));
    await userEvent.click((await tiles())[1]!);
    expect(await screen.findByText("Can't reach the farm")).toBeInTheDocument();
  });
});

describe("ACCOUNT-21, ACCOUNT-22: New farmer", () => {
  it("makes one and reopens; a refusal is shown", async () => {
    let full = true;
    const calls = await inSettings({ answers: { "POST /me/farmers": () => (full ? Response.json({ error: { code: "farmers_full", message: "You can have up to 4 farmers." } }, { status: 409 }) : Response.json({ farmers: [], max: 4 }, { status: 201 })) } });
    await userEvent.click(screen.getByRole("button", { name: /Switch farmer/ }));
    await tiles();
    await userEvent.click(screen.getByRole("button", { name: "New farmer" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("You can have up to 4 farmers.");
    expect(restart).not.toHaveBeenCalled();
    full = false;
    await userEvent.click(screen.getByRole("button", { name: "New farmer" }));
    await waitFor(() => expect(restart).toHaveBeenCalledTimes(1));
    expect(calls).toEqual(["POST /me/farmers", "POST /me/farmers"]);
  });

  it("with 4 there's no New farmer tile", async () => {
    await inSettings({ farmers: [WREN, MOSS, { ...MOSS, id: "f3" }, { ...MOSS, id: "f4" }] });
    await userEvent.click(screen.getByRole("button", { name: /Switch farmer/ }));
    expect(await tiles()).toHaveLength(4);
    expect(screen.queryByRole("button", { name: "New farmer" })).not.toBeInTheDocument();
  });

  it("a new farmer's setup leads back to the others, when there are any", async () => {
    server({ character: false, farmers: [{ ...WREN, current: false }] });
    const first = render(<App />);
    await userEvent.click(await screen.findByRole("button", { name: "Back to your farmers" }));
    expect(await screen.findByRole("heading", { name: "Who's playing?" })).toBeInTheDocument();
    await userEvent.click((await tiles())[0]!);
    await waitFor(() => expect(restart).toHaveBeenCalled());
    first.unmount();
    server({ character: false, farmers: [] });
    render(<App />);
    await screen.findByRole("heading", { name: "Create your character" });
    await waitFor(() => expect(fetch).toHaveBeenCalledWith("/api/v1/me/farmers", expect.anything()));
    expect(screen.queryByRole("button", { name: "Back to your farmers" })).not.toBeInTheDocument();
  });
});

describe("ACCOUNT-19: after signing in", () => {
  it("more than one farmer: Who's playing?, with nobody marked", async () => {
    server({ signedIn: false });
    render(<App />);
    await userEvent.click(await screen.findByRole("button", { name: "Sign in" }));
    expect(await screen.findByRole("heading", { name: "Who's playing?" })).toBeInTheDocument();
    const [wren] = await tiles();
    expect(wren).not.toHaveAttribute("aria-current");
    await userEvent.click(wren!);
    await waitFor(() => expect(restart).toHaveBeenCalledTimes(1));
  });

  it("one farmer, or already signed in: straight to the game", async () => {
    server({ signedIn: false, farmers: [WREN] });
    const first = render(<App />);
    await userEvent.click(await screen.findByRole("button", { name: "Sign in" }));
    expect(await screen.findByRole("heading", { name: "Todos" })).toBeInTheDocument();
    first.unmount();
    server();
    render(<App />);
    expect(await screen.findByRole("heading", { name: "Todos" })).toBeInTheDocument();
  });
});

describe("ACCOUNT-14: after deleting with other farmers left", () => {
  it("asks who's playing", async () => {
    await inSettings({ answers: { "DELETE /me": () => Response.json({ farmersLeft: 1 }) } });
    await userEvent.click(screen.getByRole("button", { name: "Delete this farmer" }));
    const sheet = screen.getByRole("dialog", { name: "Delete Wren and farmton?" });
    await userEvent.click(within(sheet).getByRole("button", { name: "Delete this farmer" }));
    expect(await screen.findByRole("heading", { name: "Who's playing?" })).toBeInTheDocument();
    expect(screen.queryByText("Your farm is gone.")).not.toBeInTheDocument();
  });
});
