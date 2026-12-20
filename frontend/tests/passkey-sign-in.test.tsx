import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PasskeyRejectedError, createFarm, getSession, signIn } from "../src/api";
import App from "../src/App";
import { MESSAGES, outcomeOf } from "../src/components/SignInScreen";

// Covers docs/specs/002-passkey-sign-in.md, AC-1 to AC-3 and AC-7 to AC-10 (browser side).
// The server's checks are covered in backend/tests/auth/passkey-sign-in.test.ts.

const webauthn = vi.hoisted(() => ({
  startRegistration: vi.fn(),
  startAuthentication: vi.fn(),
  browserSupportsWebAuthn: vi.fn(() => true),
}));
vi.mock("@simplewebauthn/browser", () => webauthn);
vi.mock("../src/pwa/register", () => ({ registerServiceWorker: vi.fn(async () => undefined) }));

const OPTIONS = { challenge: "abc" };
const ANSWER = { id: "cred" };

/** A fake server. `signedIn` flips when a verify call succeeds. */
function fakeServer(opts: { signedIn?: boolean; verifyStatus?: number; meStatus?: number; hasCharacter?: boolean } = {}) {
  let signedIn = opts.signedIn ?? false;
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    if (url === "/api/v1/me") {
      if (opts.meStatus) return new Response("", { status: opts.meStatus });
      return signedIn ? Response.json({ signedIn: true }) : Response.json({ error: "Not signed in" }, { status: 401 });
    }
    if (url.endsWith("/options")) return Response.json(OPTIONS);
    if (url.endsWith("/verify")) {
      expect(JSON.parse(String(init?.body))).toEqual(ANSWER);
      const status = opts.verifyStatus ?? 200;
      if (status === 200) signedIn = true;
      return status === 200 ? Response.json({ signedIn: true }) : Response.json({ error: "no" }, { status });
    }
    if (url === "/api/v1/me/character") {
      return Response.json({ character: opts.hasCharacter === false ? null : { userName: "SunnyPeach42", iconId: "fox" } });
    }
    if (url === "/api/v1/me/character/name-suggestion") return Response.json({ userName: "CozyOtter7" });
    if (url === "/api/v1/me/farm") return Response.json({ farm: { name: "Bramble Farm", iconId: "cottage" } });
    if (url === "/api/v1/health") return Response.json({ ok: true, db: true });
    throw new Error(`unexpected ${url}`);
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

beforeEach(() => {
  webauthn.startRegistration.mockReset().mockResolvedValue(ANSWER);
  webauthn.startAuthentication.mockReset().mockResolvedValue(ANSWER);
  webauthn.browserSupportsWebAuthn.mockReset().mockReturnValue(true);
});
afterEach(() => vi.unstubAllGlobals());

describe("AC-1 and AC-7: not signed in", () => {
  it("shows the sign-in screen with both buttons, the icon and the no-password line", async () => {
    fakeServer();
    const { container } = render(<App />);
    expect(await screen.findByRole("button", { name: "Create my farm" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sign in" })).toBeInTheDocument();
    expect(screen.getByTestId("wordmark")).toHaveTextContent("Peachy Acres"); // spec 034, 035 rule 5
    expect(container.querySelector('img[src="/icon-512.png"]')).not.toBeNull();
    expect(
      screen.getByText("No email or password. Your farm is saved with Face ID or your fingerprint, on this device."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Paths" })).not.toBeInTheDocument();
  });

  it("keeps both buttons at least 44 x 44 points", async () => {
    fakeServer();
    render(<App />);
    for (const name of ["Create my farm", "Sign in"]) {
      const b = await screen.findByRole("button", { name });
      expect(b.className).toContain("min-h-11");
      expect(b.className).toContain("min-w-11");
    }
  });
});

describe("AC-2: Create my farm", () => {
  it("makes a passkey, signs in and moves on to character creation (spec 003)", async () => {
    const fetchMock = fakeServer({ hasCharacter: false });
    render(<App />);
    await userEvent.click(await screen.findByRole("button", { name: "Create my farm" }));
    expect(await screen.findByRole("heading", { name: "Create your character" })).toBeInTheDocument();
    expect(webauthn.startRegistration).toHaveBeenCalledWith({ optionsJSON: OPTIONS });
    expect(fetchMock).toHaveBeenCalledWith("/api/v1/auth/register/options", expect.objectContaining({ method: "POST" }));
  });
});

describe("AC-3: Sign in", () => {
  it("uses an existing passkey, signs in and shows the game", async () => {
    const fetchMock = fakeServer();
    render(<App />);
    await userEvent.click(await screen.findByRole("button", { name: "Sign in" }));
    expect(await screen.findByRole("list", { name: "Paths" })).toBeInTheDocument();
    expect(webauthn.startAuthentication).toHaveBeenCalledWith({ optionsJSON: OPTIONS });
    expect(fetchMock).toHaveBeenCalledWith("/api/v1/auth/login/verify", expect.objectContaining({ method: "POST" }));
  });
});

describe("AC-8: one tap makes one farm", () => {
  it("disables both buttons while a sign-in runs", async () => {
    fakeServer({ hasCharacter: false });
    let finish!: (v: unknown) => void;
    webauthn.startRegistration.mockReturnValue(new Promise((r) => (finish = r)));
    render(<App />);
    const create = await screen.findByRole("button", { name: "Create my farm" });
    await userEvent.click(create);
    expect(create).toBeDisabled();
    expect(screen.getByRole("button", { name: "Sign in" })).toBeDisabled();
    await userEvent.click(create);
    expect(webauthn.startRegistration).toHaveBeenCalledTimes(1);
    finish(ANSWER);
    expect(await screen.findByRole("heading", { name: "Create your character" })).toBeInTheDocument();
  });
});

describe("AC-9: failures stay on the sign-in screen with a message", () => {
  it("cancelled", async () => {
    fakeServer();
    webauthn.startAuthentication.mockRejectedValue(Object.assign(new Error("cancel"), { name: "NotAllowedError" }));
    render(<App />);
    await userEvent.click(await screen.findByRole("button", { name: "Sign in" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(MESSAGES.cancelled);
    expect(screen.getByRole("button", { name: "Sign in" })).toBeEnabled();
  });

  it("passkey rejected by the server", async () => {
    fakeServer({ verifyStatus: 401 });
    render(<App />);
    await userEvent.click(await screen.findByRole("button", { name: "Sign in" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(MESSAGES.rejected);
  });

  it("device without passkeys", async () => {
    fakeServer();
    webauthn.browserSupportsWebAuthn.mockReturnValue(false);
    render(<App />);
    await userEvent.click(await screen.findByRole("button", { name: "Create my farm" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(MESSAGES.unsupported);
    expect(webauthn.startRegistration).not.toHaveBeenCalled();
  });

  it("clears the old message on the next try", async () => {
    fakeServer({ verifyStatus: 400 });
    render(<App />);
    await userEvent.click(await screen.findByRole("button", { name: "Create my farm" }));
    await screen.findByRole("alert");
    let finish!: (v: unknown) => void;
    webauthn.startRegistration.mockReturnValue(new Promise((r) => (finish = r)));
    await userEvent.click(screen.getByRole("button", { name: "Create my farm" }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    finish(ANSWER);
    expect(await screen.findByRole("alert")).toHaveTextContent(MESSAGES.rejected);
  });

  it("network down shows the offline screen", async () => {
    fakeServer();
    webauthn.startRegistration.mockRejectedValue(new TypeError("Failed to fetch"));
    render(<App />);
    await userEvent.click(await screen.findByRole("button", { name: "Create my farm" }));
    expect(await screen.findByText("Can't reach the farm")).toBeInTheDocument();
  });

  it("sorts every kind of failure", () => {
    expect(outcomeOf(new PasskeyRejectedError())).toBe("rejected");
    expect(outcomeOf(Object.assign(new Error("x"), { name: "NotAllowedError" }))).toBe("cancelled");
    expect(outcomeOf(Object.assign(new Error("x"), { name: "AbortError" }))).toBe("cancelled");
    expect(outcomeOf(new TypeError("Failed to fetch"))).toBe("offline");
    expect(outcomeOf(new Error("server 500"))).toBe("rejected");
    expect(outcomeOf("weird")).toBe("rejected");
  });
});

describe("AC-10: already signed in", () => {
  it("goes straight to the game with no passkey prompt", async () => {
    fakeServer({ signedIn: true });
    render(<App />);
    expect(await screen.findByRole("list", { name: "Paths" })).toBeInTheDocument();
    expect(webauthn.startAuthentication).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: "Sign in" })).not.toBeInTheDocument();
  });
});

describe("api: sign-in calls", () => {
  it("FE-18: getSession reads 200 as signed in, 401 as signed out, and throws on other errors", async () => {
    fakeServer({ signedIn: true });
    await expect(getSession()).resolves.toBe("signedIn");
    fakeServer();
    await expect(getSession()).resolves.toBe("signedOut");
    fakeServer({ meStatus: 502 });
    await expect(getSession()).rejects.toThrow("Session check failed: 502");
  });

  it("createFarm and signIn throw PasskeyRejectedError when the server says no", async () => {
    fakeServer({ verifyStatus: 400 });
    await expect(createFarm()).rejects.toBeInstanceOf(PasskeyRejectedError);
    fakeServer({ verifyStatus: 401 });
    await expect(signIn()).rejects.toBeInstanceOf(PasskeyRejectedError);
  });

  it("throw a plain error on other server failures", async () => {
    fakeServer({ verifyStatus: 500 });
    await expect(createFarm()).rejects.toThrow("/auth/register/verify failed: 500");
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 503 })));
    await expect(signIn()).rejects.toThrow("/auth/login/options failed: 503");
  });

  it("send the passkey answer as JSON", async () => {
    const fetchMock = fakeServer();
    await createFarm();
    const call = await waitFor(() => {
      const found = fetchMock.mock.calls.find(([url]) => url === "/api/v1/auth/register/verify");
      expect(found).toBeDefined();
      return found!;
    });
    const init = call[1] as RequestInit;
    expect(new Headers(init.headers).get("content-type")).toBe("application/json");
    expect(init.body).toBe(JSON.stringify(ANSWER));
  });
});
