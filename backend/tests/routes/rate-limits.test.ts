import { env } from "cloudflare:workers";
import { Hono } from "hono";
import { describe, expect, it } from "vitest";
import wranglerConfig from "../../wrangler.jsonc?raw";
import { bindingLimiters, clientAddress, RATE_LIMITS, rateLimit, type Limiters } from "../../src/http/rate-limit";
import { createApp } from "../../src/index";
import { NOW, signedInFarm } from "../helpers/session";

// Covers docs/specs/013-rate-limits.md, AC-1 to AC-4 and AC-6 (server side).
// Cloudflare's counters run on the wall clock, so these tests use exact in-memory counters
// instead, and check separately that the real bindings carry the same numbers.

function countingLimiter(limit: number): RateLimit {
  const counts = new Map<string, number>();
  return {
    limit: async ({ key }) => {
      const n = (counts.get(key) ?? 0) + 1;
      counts.set(key, n);
      return { success: n <= limit };
    },
  };
}

function freshApp() {
  const limiters: Limiters = {
    signIn: countingLimiter(RATE_LIMITS.signIn),
    player: countingLimiter(RATE_LIMITS.player),
    names: countingLimiter(RATE_LIMITS.names),
  };
  return createApp(() => NOW, undefined, () => limiters);
}

function send(app: ReturnType<typeof createApp>, method: string, path: string, headers: Record<string, string> = {}) {
  return app.request(path, { method, headers: { "content-type": "application/json", ...headers } }, env);
}

async function expectLimited(res: Response) {
  expect(res.status).toBe(429);
  expect(res.headers.get("Retry-After")).toBe("60");
  expect(res.headers.get("Cache-Control")).toBe("no-store");
  expect(await res.json()).toEqual({
    error: { code: "rate_limited", message: "Too many requests. Wait a minute and try again." },
  });
}

describe("AC-1: sign-in is limited per address", () => {
  it("allows 20 a minute, then answers 429; another address is not affected", async () => {
    const app = freshApp();
    const from = (ip: string) => send(app, "POST", "/api/v1/auth/login/options", { "CF-Connecting-IP": ip });
    for (let i = 0; i < 20; i++) expect((await from("203.0.113.7")).status).toBe(200);
    await expectLimited(await from("203.0.113.7"));
    expect((await from("198.51.100.9")).status).toBe(200);
  });

  it("covers every sign-in address", async () => {
    const app = freshApp();
    const ip = { "CF-Connecting-IP": "203.0.113.8" };
    for (let i = 0; i < 20; i++) await send(app, "POST", "/api/v1/auth/login/options", ip);
    await expectLimited(await send(app, "POST", "/api/v1/auth/register/options", ip));
    await expectLimited(await send(app, "POST", "/api/v1/auth/login/verify", ip));
    await expectLimited(await send(app, "POST", "/api/v1/auth/register/verify", ip));
  });

  it("a request without an address (never the case on Cloudflare) is not counted", async () => {
    const app = freshApp();
    for (let i = 0; i < 25; i++) expect((await send(app, "POST", "/api/v1/auth/login/options")).status).toBe(200);
  });
});

describe("AC-2: the player's requests are limited per farm", () => {
  it("allows 120 a minute, then answers 429; another farm is not affected", async () => {
    const app = freshApp();
    const one = await signedInFarm();
    const two = await signedInFarm();
    for (let i = 0; i < 120; i++) expect((await send(app, "GET", "/api/v1/me", { cookie: one })).status).toBe(200);
    await expectLimited(await send(app, "GET", "/api/v1/me/inventory", { cookie: one }));
    await expectLimited(await send(app, "DELETE", "/api/v1/me", { cookie: one }));
    expect((await send(app, "GET", "/api/v1/me/inventory", { cookie: two })).status).toBe(200);
  });

  it("a request without a session is answered 401, not counted", async () => {
    const app = freshApp();
    for (let i = 0; i < 125; i++) expect((await send(app, "GET", "/api/v1/me")).status).toBe(401);
  });
});

describe("AC-3: name suggestions are limited per farm", () => {
  it("allows 30 a minute across both, then answers 429; other requests still work", async () => {
    const app = freshApp();
    const farm = await signedInFarm();
    for (let i = 0; i < 15; i++) {
      expect((await send(app, "GET", "/api/v1/me/character/name-suggestion", { cookie: farm })).status).toBe(200);
      expect((await send(app, "GET", "/api/v1/me/farm/name-suggestion", { cookie: farm })).status).toBe(200);
    }
    await expectLimited(await send(app, "GET", "/api/v1/me/character/name-suggestion", { cookie: farm }));
    await expectLimited(await send(app, "GET", "/api/v1/me/farm/name-suggestion", { cookie: farm }));
    expect((await send(app, "GET", "/api/v1/me", { cookie: farm })).status).toBe(200);
  });

  it("a name suggestion also counts against the player limit", async () => {
    const app = freshApp();
    const farm = await signedInFarm();
    for (let i = 0; i < 30; i++) await send(app, "GET", "/api/v1/me/farm/name-suggestion", { cookie: farm });
    for (let i = 0; i < 90; i++) expect((await send(app, "GET", "/api/v1/me", { cookie: farm })).status).toBe(200);
    await expectLimited(await send(app, "GET", "/api/v1/me", { cookie: farm }));
  });
});

describe("AC-4: health and version are never limited", () => {
  it.each(["/api/v1/health", "/api/v1/version"])("%s", async (path) => {
    const app = createApp(() => NOW, undefined, () => ({
      signIn: countingLimiter(0),
      player: countingLimiter(0),
      names: countingLimiter(0),
    }));
    for (let i = 0; i < 3; i++) expect((await send(app, "GET", path, { "CF-Connecting-IP": "203.0.113.9" })).status).toBe(200);
  });
});

describe("AC-6: no address is stored", () => {
  it("no table holds the caller's address after sign-in requests", async () => {
    const app = freshApp();
    const address = "192.0.2.123";
    for (let i = 0; i < 3; i++) await send(app, "POST", "/api/v1/auth/login/options", { "CF-Connecting-IP": address });
    const tables = await env.DB.prepare(
      "select name from sqlite_master where type = 'table' and name not like 'sqlite_%' and name not like '_cf_%'",
    ).all<{ name: string }>();
    for (const { name } of tables.results) {
      const rows = await env.DB.prepare(`select * from "${name}"`).all();
      expect(JSON.stringify(rows.results)).not.toContain(address);
    }
  });
});

describe("Edge case: a failing limiter lets requests through", () => {
  it("the game stays playable", async () => {
    const broken: RateLimit = { limit: async () => Promise.reject(new Error("limiter down")) };
    const app = createApp(() => NOW, undefined, () => ({ signIn: broken, player: broken, names: broken }));
    const farm = await signedInFarm();
    expect((await send(app, "GET", "/api/v1/me/farm/name-suggestion", { cookie: farm })).status).toBe(200);
    expect((await send(app, "POST", "/api/v1/auth/login/options", { "CF-Connecting-IP": "203.0.113.10" })).status).toBe(200);
  });

  it("a missing limiter lets requests through", async () => {
    const app = createApp(() => NOW, undefined, () => ({}));
    expect((await send(app, "GET", "/api/v1/me", { cookie: await signedInFarm() })).status).toBe(200);
  });
});

describe("Rule 1: the real Cloudflare bindings", () => {
  it("wrangler.jsonc carries the same numbers, each over 60 seconds", () => {
    const json = JSON.parse(wranglerConfig.replace(/^\s*\/\/.*$/gm, "")) as {
      ratelimits: { name: string; namespace_id: string; simple: { limit: number; period: number } }[];
    };
    const byName = Object.fromEntries(json.ratelimits.map((r) => [r.name, r.simple]));
    expect(byName).toEqual({
      SIGN_IN_LIMIT: { limit: RATE_LIMITS.signIn, period: 60 },
      PLAYER_LIMIT: { limit: RATE_LIMITS.player, period: 60 },
      NAMES_LIMIT: { limit: RATE_LIMITS.names, period: 60 },
    });
    expect(new Set(json.ratelimits.map((r) => r.namespace_id)).size).toBe(3);
  });

  it("the default app uses the bindings, and they answer", async () => {
    const limiters = bindingLimiters(env);
    expect(limiters).toEqual({ signIn: env.SIGN_IN_LIMIT, player: env.PLAYER_LIMIT, names: env.NAMES_LIMIT });
    expect(await env.SIGN_IN_LIMIT.limit({ key: `test:${crypto.randomUUID()}` })).toEqual({ success: true });
    const app = createApp(() => NOW);
    expect((await send(app, "GET", "/api/v1/me", { cookie: await signedInFarm() })).status).toBe(200);
  });

  it("clientAddress reads Cloudflare's header", async () => {
    const app = new Hono().get("/", (c) => c.text(clientAddress(c) ?? "none"));
    expect(await (await app.request("/", { headers: { "CF-Connecting-IP": "203.0.113.1" } })).text()).toBe("203.0.113.1");
    expect(await (await app.request("/")).text()).toBe("none");
  });

  it("rateLimit works on its own", async () => {
    const names = countingLimiter(1);
    const app = new Hono<{ Bindings: Cloudflare.Env }>()
      .use(rateLimit(() => ({ names }), "names", () => "k"))
      .get("/", (c) => c.text("ok"));
    expect((await app.request("/", {}, env)).status).toBe(200);
    expect((await app.request("/", {}, env)).status).toBe(429);
  });
});
