import { describe, expect, it, vi } from "vitest";
import {
  CACHE_NAME,
  cleanupOldCaches,
  handleRequest,
  isSkipWaitingMessage,
  shouldHandle,
} from "../../src/sw/logic";
import { makeCaches, navRequest } from "../helpers/fakeCaches";

// docs/tech/frontend.md FE-12: the service worker caches the app shell, never /api/*.

const ORIGIN = "https://game.test";
const ok = (body = "ok") => new Response(body, { status: 200 });

function deps(fetchImpl: (req: Request) => Promise<Response>) {
  const caches = makeCaches();
  const fetchMock = vi.fn(fetchImpl);
  return { caches, fetchMock, d: { caches, fetch: fetchMock } };
}

describe("FE-12: shouldHandle", () => {
  it("handles same-origin GET requests for pages and files", () => {
    expect(shouldHandle(new Request(`${ORIGIN}/`), ORIGIN)).toBe(true);
    expect(shouldHandle(new Request(`${ORIGIN}/assets/app.js`), ORIGIN)).toBe(true);
    expect(shouldHandle(new Request(`${ORIGIN}/manifest.json`), ORIGIN)).toBe(true);
  });

  it("never handles API calls", () => {
    expect(shouldHandle(new Request(`${ORIGIN}/api/health`), ORIGIN)).toBe(false);
    expect(shouldHandle(new Request(`${ORIGIN}/api`), ORIGIN)).toBe(false);
    expect(shouldHandle(new Request(`${ORIGIN}/api/farm/plant`), ORIGIN)).toBe(false);
  });

  it("does not treat paths that only start with the letters api as API calls", () => {
    expect(shouldHandle(new Request(`${ORIGIN}/apple-touch-icon.png`), ORIGIN)).toBe(true);
  });

  it("ignores non-GET requests", () => {
    expect(shouldHandle(new Request(`${ORIGIN}/`, { method: "POST" }), ORIGIN)).toBe(false);
  });

  it("ignores other origins", () => {
    expect(shouldHandle(new Request("https://other.test/"), ORIGIN)).toBe(false);
  });
});

describe("FE-12: navigations (network first, app shell fallback)", () => {
  it("returns the network page and keeps a copy as the app shell", async () => {
    const { caches, d } = deps(async () => ok("fresh"));
    const res = await handleRequest(navRequest(`${ORIGIN}/farm`), d);
    expect(await res.text()).toBe("fresh");
    const cache = await caches.open(CACHE_NAME);
    expect(await (await cache.match(`${ORIGIN}/`))?.text()).toBe("fresh");
  });

  it("serves the cached app shell for any page when offline", async () => {
    const online = deps(async () => ok("shell"));
    await handleRequest(navRequest(`${ORIGIN}/`), online.d);

    const offline = {
      caches: online.caches,
      fetch: vi.fn(async () => {
        throw new TypeError("offline");
      }),
    };
    const res = await handleRequest(navRequest(`${ORIGIN}/farm`), offline);
    expect(await res.text()).toBe("shell");
  });

  it("answers 503 when offline and nothing is cached yet", async () => {
    const { d } = deps(async () => {
      throw new TypeError("offline");
    });
    const res = await handleRequest(navRequest(`${ORIGIN}/`), d);
    expect(res.status).toBe(503);
  });

  it("does not cache error pages", async () => {
    const { caches, d } = deps(async () => new Response("boom", { status: 500 }));
    const res = await handleRequest(navRequest(`${ORIGIN}/`), d);
    expect(res.status).toBe(500);
    const cache = await caches.open(CACHE_NAME);
    expect(await cache.match(`${ORIGIN}/`)).toBeUndefined();
  });
});

describe("FE-12: built assets (cache first)", () => {
  it("fetches once, then serves from cache", async () => {
    const { fetchMock, d } = deps(async () => ok("js"));
    const req = () => new Request(`${ORIGIN}/assets/app-abc123.js`);

    expect(await (await handleRequest(req(), d)).text()).toBe("js");
    expect(await (await handleRequest(req(), d)).text()).toBe("js");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("does not cache failed responses", async () => {
    const { caches, d } = deps(async () => new Response("nope", { status: 404 }));
    const res = await handleRequest(new Request(`${ORIGIN}/assets/missing.js`), d);
    expect(res.status).toBe(404);
    const cache = await caches.open(CACHE_NAME);
    expect(await cache.match(`${ORIGIN}/assets/missing.js`)).toBeUndefined();
  });

  it("fails when offline and the asset was never cached", async () => {
    const { d } = deps(async () => {
      throw new TypeError("offline");
    });
    await expect(handleRequest(new Request(`${ORIGIN}/assets/x.js`), d)).rejects.toThrow("offline");
  });
});

describe("FE-12: a page sent in place of a file (the server's single-page fallback, mid-release)", () => {
  const page = () => new Response("<!doctype html>", { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" } });
  const css = () => new Response("body{}", { status: 200, headers: { "Content-Type": "text/css" } });

  it.each(["/assets/main-new.css", "/icons/item-gold.png", "/scenes/pond.png"])("is not cached for %s, so the next open gets the real file", async (file) => {
    const answers = [page(), css()];
    const { fetchMock, d } = deps(async () => answers.shift()!);
    const req = () => new Request(`${ORIGIN}${file}`);
    await handleRequest(req(), d);
    expect(await (await handleRequest(req(), d)).text()).toBe("body{}");
    await handleRequest(req(), d);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("a copy already stuck in the cache is ignored and replaced", async () => {
    const { caches, d } = deps(async () => css());
    const url = `${ORIGIN}/assets/main-new.css`;
    const cache = await caches.open(CACHE_NAME);
    await cache.put(url, page());
    expect(await (await handleRequest(new Request(url), d)).text()).toBe("body{}");
    expect(await (await cache.match(url))?.text()).toBe("body{}");
  });
});

describe("FE-12: other files such as icons and the manifest (network first)", () => {
  it("returns the fresh file and caches it", async () => {
    const { caches, d } = deps(async () => ok("manifest-v1"));
    const res = await handleRequest(new Request(`${ORIGIN}/manifest.json`), d);
    expect(await res.text()).toBe("manifest-v1");
    const cache = await caches.open(CACHE_NAME);
    expect(await (await cache.match(`${ORIGIN}/manifest.json`))?.text()).toBe("manifest-v1");
  });

  it("falls back to the cached copy when offline", async () => {
    const online = deps(async () => ok("manifest-v1"));
    await handleRequest(new Request(`${ORIGIN}/manifest.json`), online.d);

    const res = await handleRequest(new Request(`${ORIGIN}/manifest.json`), {
      caches: online.caches,
      fetch: vi.fn(async () => {
        throw new TypeError("offline");
      }),
    });
    expect(await res.text()).toBe("manifest-v1");
  });

  it("does not cache failed responses and returns them as they are", async () => {
    const { caches, d } = deps(async () => new Response("gone", { status: 404 }));
    const res = await handleRequest(new Request(`${ORIGIN}/icon.png`), d);
    expect(res.status).toBe(404);
    const cache = await caches.open(CACHE_NAME);
    expect(await cache.match(`${ORIGIN}/icon.png`)).toBeUndefined();
  });

  it("fails when offline and nothing is cached", async () => {
    const { d } = deps(async () => {
      throw new TypeError("offline");
    });
    await expect(handleRequest(new Request(`${ORIGIN}/icon.png`), d)).rejects.toThrow("offline");
  });
});

describe("FE-12: cleanupOldCaches", () => {
  it("deletes every cache except the current one", async () => {
    const caches = makeCaches();
    await caches.open("peachy-shell-v0");
    await caches.open(CACHE_NAME);
    await caches.open("something-else");

    await cleanupOldCaches(caches);

    expect(await caches.keys()).toEqual([CACHE_NAME]);
  });
});

describe("isSkipWaitingMessage", () => {
  it("accepts the skip-waiting message", () => {
    expect(isSkipWaitingMessage({ type: "SKIP_WAITING" })).toBe(true);
  });

  it.each([null, undefined, "SKIP_WAITING", 42, {}, { type: "OTHER" }])("rejects %j", (value) => {
    expect(isSkipWaitingMessage(value)).toBe(false);
  });
});
