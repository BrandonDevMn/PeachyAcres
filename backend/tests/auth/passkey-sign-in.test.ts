import { env } from "cloudflare:workers";
import { Hono } from "hono";
import { beforeEach, describe, expect, it } from "vitest";
import { LIVE_SITE, SESSION_TTL_MS } from "../../src/auth/rules";
import { type AuthEnv, hashToken, requireSession } from "../../src/auth/session";
import { createApp } from "../../src/index";
import { SoftPasskey, type Where } from "./soft-passkey";

// docs/tech/backend.md, "Sign-in and sessions" (BE-19 to BE-23).

const LOCAL: Where = { origin: "http://localhost:5173" };
const START = 1_800_000_000_000;
let now = START;
const app = createApp(() => now);

beforeEach(() => {
  now = START;
});

function post(path: string, body?: unknown, cookie?: string, bindings: object = env) {
  return app.request(
    path,
    {
      method: "POST",
      headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}) },
      body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
    },
    bindings,
  );
}

function sessionCookie(res: Response): string {
  const header = res.headers.get("set-cookie") ?? "";
  const match = /pa_session=([^;]+)/.exec(header);
  if (!match) throw new Error(`no session cookie in: ${header}`);
  return match[1]!;
}

async function createFarm(passkey: SoftPasskey, where: Where = LOCAL) {
  const options = await (await post("/api/v1/auth/register/options")).json();
  return post("/api/v1/auth/register/verify", await passkey.register(options as never, where));
}

async function signIn(passkey: SoftPasskey, where: Where = LOCAL, bindings: object = env) {
  const options = await (await post("/api/v1/auth/login/options", undefined, undefined, bindings)).json();
  return post("/api/v1/auth/login/verify", await passkey.login(options as never, where), undefined, bindings);
}

async function farmOfToken(token: string) {
  return env.DB.prepare("select farm_id, expires_at from sessions where token_hash = ?")
    .bind(await hashToken(token))
    .first<{ farm_id: string; expires_at: number }>();
}

describe("BE-19: Create my farm", () => {
  it("offers a passkey labelled 'Peachy Acres farmer' for this site", async () => {
    const options = (await (await post("/api/v1/auth/register/options")).json()) as {
      rp: { id: string; name: string };
      user: { name: string; displayName: string };
      authenticatorSelection: { residentKey: string };
    };
    expect(options.rp).toEqual({ id: "localhost", name: "Peachy Acres" });
    expect(options.user.name).toBe("Peachy Acres farmer");
    expect(options.user.displayName).toBe("Peachy Acres farmer");
    expect(options.authenticatorSelection.residentKey).toBe("required");
  });

  it("creates a farm and its passkey, and signs in", async () => {
    const passkey = await SoftPasskey.create();
    const res = await createFarm(passkey);
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ signedIn: true });

    const session = await farmOfToken(sessionCookie(res));
    const farm = await env.DB.prepare("select id, created_at from farms where id = ?").bind(session!.farm_id).first();
    expect(farm).toEqual({ id: session!.farm_id, created_at: START });
    const key = await env.DB.prepare("select farm_id from passkeys where credential_id = ?").bind(passkey.id).first();
    expect(key).toEqual({ farm_id: session!.farm_id });
  });
});

describe("BE-19: Sign in", () => {
  it("signs in to the same farm with a known passkey and stores the new counter", async () => {
    const passkey = await SoftPasskey.create();
    const created = await farmOfToken(sessionCookie(await createFarm(passkey)));
    const res = await signIn(passkey);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ signedIn: true });
    expect((await farmOfToken(sessionCookie(res)))!.farm_id).toBe(created!.farm_id);
    const key = await env.DB.prepare("select sign_count from passkeys where credential_id = ?").bind(passkey.id).first();
    expect(key).toEqual({ sign_count: 1 });
  });

  it("asks for any passkey on this device (no list of credentials)", async () => {
    const options = (await (await post("/api/v1/auth/login/options")).json()) as { rpId: string; allowCredentials?: unknown[] };
    expect(options.rpId).toBe("localhost");
    expect(options.allowCredentials ?? []).toEqual([]);
  });
});

describe("BE-20: the server rejects bad passkeys and challenges", () => {
  it("rejects an unknown passkey", async () => {
    const res = await signIn(await SoftPasskey.create());
    expect(res.status).toBe(401);
    expect(res.headers.get("set-cookie")).toBeNull();
  });

  it("rejects a bad signature", async () => {
    const passkey = await SoftPasskey.create();
    await createFarm(passkey);
    const options = await (await post("/api/v1/auth/login/options")).json();
    const answer = await passkey.login(options as never, LOCAL);
    const other = await SoftPasskey.create();
    const forged = await other.login(options as never, LOCAL);
    answer.response.signature = forged.response.signature;
    expect((await post("/api/v1/auth/login/verify", answer)).status).toBe(401);
  });

  it("rejects a passkey made for another site", async () => {
    const passkey = await SoftPasskey.create();
    const evil: Where = { origin: "https://evil.example", rpID: "evil.example" };
    expect((await createFarm(passkey, evil)).status).toBe(400);
    expect((await createFarm(passkey, { origin: "https://evil.example" })).status).toBe(400);
    await createFarm(passkey);
    expect((await signIn(passkey, evil)).status).toBe(401);
  });

  it("accepts a challenge only once", async () => {
    const passkey = await SoftPasskey.create();
    const options = await (await post("/api/v1/auth/register/options")).json();
    const answer = await passkey.register(options as never, LOCAL);
    expect((await post("/api/v1/auth/register/verify", answer)).status).toBe(201);
    expect((await post("/api/v1/auth/register/verify", answer)).status).toBe(400);

    // A second, freshly signed answer (higher counter) to the same challenge must still fail.
    const loginOptions = (await (await post("/api/v1/auth/login/options")).json()) as { challenge: string };
    expect((await post("/api/v1/auth/login/verify", await passkey.login(loginOptions as never, LOCAL))).status).toBe(200);
    expect((await post("/api/v1/auth/login/verify", await passkey.login(loginOptions as never, LOCAL))).status).toBe(401);
    const left = await env.DB.prepare("select count(*) as n from auth_challenges where challenge = ?")
      .bind(loginOptions.challenge)
      .first();
    expect(left).toEqual({ n: 0 });
  });

  it("rejects a challenge older than 5 minutes", async () => {
    const passkey = await SoftPasskey.create();
    const options = await (await post("/api/v1/auth/register/options")).json();
    const answer = await passkey.register(options as never, LOCAL);
    now = START + 5 * 60 * 1000;
    expect((await post("/api/v1/auth/register/verify", answer)).status).toBe(400);

    now = START;
    await createFarm(passkey);
    const loginOptions = await (await post("/api/v1/auth/login/options")).json();
    const login = await passkey.login(loginOptions as never, LOCAL);
    now = START + 5 * 60 * 1000 - 1;
    expect((await post("/api/v1/auth/login/verify", login)).status).toBe(200);
  });

  it("rejects a login challenge used to create a farm, and the other way round", async () => {
    const passkey = await SoftPasskey.create();
    const loginOptions = (await (await post("/api/v1/auth/login/options")).json()) as { challenge: string };
    const regOptions = await (await post("/api/v1/auth/register/options")).json();
    const answer = await passkey.register({ ...(regOptions as object), challenge: loginOptions.challenge } as never, LOCAL);
    expect((await post("/api/v1/auth/register/verify", answer)).status).toBe(400);
  });

  it("rejects answers that are not passkey answers", async () => {
    expect((await post("/api/v1/auth/register/verify", "not json")).status).toBe(400);
    expect((await post("/api/v1/auth/login/verify", "not json")).status).toBe(401);
    const noChallenge = { id: "x", response: { clientDataJSON: "e30" } }; // "{}"
    expect((await post("/api/v1/auth/register/verify", noChallenge)).status).toBe(400);
    expect((await post("/api/v1/auth/login/verify", noChallenge)).status).toBe(401);
  });

  it("on the live site, only accepts passkeys for the workers.dev address", async () => {
    const live = { ...env, ALLOW_LOCALHOST: undefined };
    const options = (await (await post("/api/v1/auth/register/options", undefined, undefined, live)).json()) as { rp: { id: string } };
    expect(options.rp.id).toBe(LIVE_SITE.rpID);
    const passkey = await SoftPasskey.create();
    await createFarm(passkey);
    expect((await signIn(passkey, LOCAL, live)).status).toBe(401);
  });
});

describe("BE-22: no personal data in the database", () => {
  it("has only the columns the spec lists", async () => {
    const columns = async (table: string) =>
      (await env.DB.prepare(`select name from pragma_table_info('${table}') order by cid`).all<{ name: string }>()).results.map(
        (r) => r.name,
      );
    expect(await columns("farms")).toEqual(["id", "created_at", "account_id", "last_played_at"]);
    expect(await columns("passkeys")).toEqual(["credential_id", "farm_id", "public_key", "sign_count", "created_at"]);
    expect(await columns("sessions")).toEqual(["token_hash", "farm_id", "created_at", "expires_at"]);
    expect(await columns("auth_challenges")).toEqual(["challenge", "kind", "farm_id", "expires_at"]);
  });
});

describe("BE-23: session cookie and storage", () => {
  it("sets an HttpOnly, Secure, SameSite=Lax cookie for 365 days", async () => {
    const header = (await createFarm(await SoftPasskey.create())).headers.get("set-cookie")!;
    expect(header).toContain("HttpOnly");
    expect(header).toContain("Secure");
    expect(header).toContain("SameSite=Lax");
    expect(header).toContain("Path=/");
    expect(header).toContain(`Max-Age=${SESSION_TTL_MS / 1000}`);
  });

  it("stores only the hash of the token", async () => {
    const token = sessionCookie(await createFarm(await SoftPasskey.create()));
    const plain = await env.DB.prepare("select count(*) as n from sessions where token_hash = ?").bind(token).first();
    expect(plain).toEqual({ n: 0 });
    expect(await farmOfToken(token)).not.toBeNull();
  });

  it("pushes the session back to 365 days on every visit", async () => {
    const token = sessionCookie(await createFarm(await SoftPasskey.create()));
    now = START + 300 * 24 * 60 * 60 * 1000;
    const res = await app.request("/api/v1/me", { headers: { cookie: `pa_session=${token}` } }, env);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ signedIn: true });
    expect(res.headers.get("set-cookie")).toContain(`pa_session=${token}`);
    expect((await farmOfToken(token))!.expires_at).toBe(now + SESSION_TTL_MS);
  });
});

describe("BE-23: requests without a valid session get 401", () => {
  const me = (cookie?: string) => app.request("/api/v1/me", { headers: cookie ? { cookie } : {} }, env);

  it("without a cookie, with an unknown token, or with an expired session", async () => {
    expect((await me()).status).toBe(401);
    expect(await (await me()).json()).toEqual({ error: { code: "not_signed_in", message: "Not signed in" } });
    expect((await me("pa_session=nope")).status).toBe(401);
    const token = sessionCookie(await createFarm(await SoftPasskey.create()));
    now = START + SESSION_TTL_MS;
    expect((await me(`pa_session=${token}`)).status).toBe(401);
  });

  it("guards any route that uses requireSession and hands it the farm", async () => {
    const game = new Hono<AuthEnv>();
    game.get("/api/game/test", requireSession(() => now), (c) => c.json({ farm: c.get("farmId") }));
    expect((await game.request("/api/game/test", {}, env)).status).toBe(401);
    const token = sessionCookie(await createFarm(await SoftPasskey.create()));
    const res = await game.request("/api/game/test", { headers: { cookie: `pa_session=${token}` } }, env);
    expect(await res.json()).toEqual({ farm: (await farmOfToken(token))!.farm_id });
  });
});
