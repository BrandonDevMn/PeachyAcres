// Service worker entry. Built to /sw.js (see vite.config.ts). It only connects browser events
// to the logic in ./logic.ts, which has the unit tests.
//
// Updates: a new version waits until the player taps Reload in the app, which sends a
// SKIP_WAITING message. That avoids swapping the game's code while it is being played.

import { cleanupOldCaches, handleRequest, isSkipWaitingMessage, shouldHandle } from "./logic";
import type { CacheStorageLike } from "./logic";

interface ExtendableEventLike {
  waitUntil(promise: Promise<unknown>): void;
}
interface FetchEventLike {
  request: Request;
  respondWith(response: Promise<Response>): void;
}
interface MessageEventLike {
  data: unknown;
}
interface WorkerScope {
  addEventListener(type: "activate", listener: (event: ExtendableEventLike) => void): void;
  addEventListener(type: "fetch", listener: (event: FetchEventLike) => void): void;
  addEventListener(type: "message", listener: (event: MessageEventLike) => void): void;
  skipWaiting(): Promise<void>;
  clients: { claim(): Promise<void> };
  location: { origin: string };
}

// The DOM and WebWorker type libraries clash, so the worker scope is described locally.
const scope = self as unknown as WorkerScope;
const storage = caches as unknown as CacheStorageLike;

scope.addEventListener("activate", (event) => {
  event.waitUntil(Promise.all([cleanupOldCaches(storage), scope.clients.claim()]));
});

scope.addEventListener("fetch", (event) => {
  if (!shouldHandle(event.request, scope.location.origin)) return;
  event.respondWith(handleRequest(event.request, { caches: storage, fetch: (request) => fetch(request) }));
});

scope.addEventListener("message", (event) => {
  if (isSkipWaitingMessage(event.data)) void scope.skipWaiting();
});
