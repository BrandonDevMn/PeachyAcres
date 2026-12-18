import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CACHE_NAME } from "../../src/sw/logic";
import { makeCaches } from "../helpers/fakeCaches";

// Covers docs/specs/001-mobile-pwa.md, AC-5 and AC-10: the service worker entry file only
// wires browser events to the logic that is tested in sw-logic.test.ts.

interface WorkerEvent {
  waitUntil?(p: Promise<unknown>): void;
  respondWith?(p: Promise<Response>): void;
  request?: Request;
  data?: unknown;
}

let handlers: Record<string, (e: WorkerEvent) => void>;
let scope: { skipWaiting: ReturnType<typeof vi.fn>; claim: ReturnType<typeof vi.fn> };
let caches: ReturnType<typeof makeCaches>;
let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(async () => {
  vi.resetModules();
  handlers = {};
  caches = makeCaches();
  fetchMock = vi.fn(async () => new Response("net"));
  scope = { skipWaiting: vi.fn(async () => {}), claim: vi.fn(async () => {}) };

  vi.stubGlobal("self", {
    addEventListener: (type: string, handler: (e: WorkerEvent) => void) => {
      handlers[type] = handler;
    },
    skipWaiting: scope.skipWaiting,
    clients: { claim: scope.claim },
    location: { origin: "https://game.test" },
  });
  vi.stubGlobal("caches", caches);
  vi.stubGlobal("fetch", fetchMock);

  await import("../../src/sw/worker");
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("service worker events", () => {
  it("registers fetch, activate, and message handlers", () => {
    expect(Object.keys(handlers).sort()).toEqual(["activate", "fetch", "message"]);
  });

  it("on activate, removes old caches and takes control of open pages", async () => {
    await caches.open("peachy-shell-v0");
    await caches.open(CACHE_NAME);
    let pending: Promise<unknown> = Promise.resolve();

    handlers.activate!({ waitUntil: (p) => (pending = p) });
    await pending;

    expect(await caches.keys()).toEqual([CACHE_NAME]);
    expect(scope.claim).toHaveBeenCalledTimes(1);
  });

  it("answers page requests through the cache logic", async () => {
    let answer: Promise<Response> | undefined;
    handlers.fetch!({
      request: new Request("https://game.test/assets/app.js"),
      respondWith: (p) => (answer = p),
    });
    expect(await (await answer)?.text()).toBe("net");
  });

  it("AC-5: leaves API requests to the network", () => {
    const respondWith = vi.fn();
    handlers.fetch!({ request: new Request("https://game.test/api/health"), respondWith });
    expect(respondWith).not.toHaveBeenCalled();
  });

  it("AC-10: activates a waiting version when told to", () => {
    handlers.message!({ data: { type: "SKIP_WAITING" } });
    expect(scope.skipWaiting).toHaveBeenCalledTimes(1);
  });

  it("ignores other messages", () => {
    handlers.message!({ data: { type: "HELLO" } });
    expect(scope.skipWaiting).not.toHaveBeenCalled();
  });
});
