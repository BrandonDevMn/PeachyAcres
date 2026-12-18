import type { HealthResponse } from "@shared/types";
import { startAuthentication, startRegistration } from "@simplewebauthn/browser";

export async function getHealth(): Promise<HealthResponse> {
  const res = await fetch("/api/health");
  if (!res.ok) {
    throw new Error(`Health check failed: ${res.status}`);
  }
  return (await res.json()) as HealthResponse;
}

// Passkey sign-in, docs/specs/002-passkey-sign-in.md.

/** The server looked at the passkey and said no (bad, unknown or expired). */
export class PasskeyRejectedError extends Error {
  constructor() {
    super("Passkey rejected");
    this.name = "PasskeyRejectedError";
  }
}

/** Whether this device has a valid session. Throws when the server can't be reached. */
export async function getSession(): Promise<"signedIn" | "signedOut"> {
  const res = await fetch("/api/auth/me");
  if (res.status === 401) return "signedOut";
  if (!res.ok) throw new Error(`Session check failed: ${res.status}`);
  return "signedIn";
}

async function post(path: string, body?: unknown): Promise<Response> {
  return fetch(path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

async function options<T>(path: string): Promise<T> {
  const res = await post(path);
  if (!res.ok) throw new Error(`${path} failed: ${res.status}`);
  return (await res.json()) as T;
}

async function verify(path: string, answer: unknown, rejected: number): Promise<void> {
  const res = await post(path, answer);
  if (res.status === rejected) throw new PasskeyRejectedError();
  if (!res.ok) throw new Error(`${path} failed: ${res.status}`);
}

/** "Create my farm": a new farm and a new passkey on this device, then signed in. */
export async function createFarm(): Promise<void> {
  const optionsJSON = await options<Parameters<typeof startRegistration>[0]["optionsJSON"]>("/api/auth/register/options");
  const answer = await startRegistration({ optionsJSON });
  await verify("/api/auth/register/verify", answer, 400);
}

/** "Sign in": an existing Peachy Acres passkey on this device, then signed in. */
export async function signIn(): Promise<void> {
  const optionsJSON = await options<Parameters<typeof startAuthentication>[0]["optionsJSON"]>("/api/auth/login/options");
  const answer = await startAuthentication({ optionsJSON });
  await verify("/api/auth/login/verify", answer, 401);
}
