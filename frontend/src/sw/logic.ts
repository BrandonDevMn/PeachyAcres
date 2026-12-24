// Service worker logic, kept free of browser globals so it can be unit tested.
// The entry file that connects it to browser events is ./worker.ts.
//
// Rules from docs/tech/frontend.md (FE-12): cache the app shell so the game opens instantly,
// never touch /api/*, and never keep game state offline.

export const CACHE_NAME = "peachy-shell-v1";

// docs/ux/design-system.md: icons are kept on the phone (cache first) in a cache named after the build, so a new
// build with changed art fetches the new pictures. Set by vite.config.ts.
declare const __ICON_CACHE__: string;
export const ICON_CACHE: string = __ICON_CACHE__;

export interface CacheLike {
  match(key: string | Request): Promise<Response | undefined>;
  put(key: string | Request, response: Response): Promise<void>;
}

export interface CacheStorageLike {
  open(name: string): Promise<CacheLike>;
  keys(): Promise<string[]>;
  delete(name: string): Promise<boolean>;
}

export interface Deps {
  caches: CacheStorageLike;
  fetch: (request: Request) => Promise<Response>;
}

/** Only same-origin GET requests, and never the API. */
export function shouldHandle(request: Request, origin: string): boolean {
  if (request.method !== "GET") return false;
  const url = new URL(request.url);
  if (url.origin !== origin) return false;
  return url.pathname !== "/api" && !url.pathname.startsWith("/api/");
}

export async function handleRequest(request: Request, deps: Deps): Promise<Response> {
  const url = new URL(request.url);
  if (request.mode === "navigate") {
    return networkFirst(request, deps, new URL("/", url.origin).href, offlineFallback);
  }
  if (url.pathname.startsWith("/assets/")) {
    return cacheFirst(request, deps, CACHE_NAME);
  }
  // Icons, scenes, banners, the casino games' pictures and the sounds never change within a build: cache-first, per-build cache.
  if (["/icons/", "/scenes/", "/farm/", "/town/", "/games/", "/aquarium/", "/bonfire/", "/dice/", "/solitaire/", "/cards/", "/backdrops/", "/sounds/"].some((folder) => url.pathname.startsWith(folder))) {
    return cacheFirst(request, deps, ICON_CACHE);
  }
  return networkFirst(request, deps, request.url);
}

/** Network first. Successful responses are stored under `key` and used when offline. */
async function networkFirst(
  request: Request,
  deps: Deps,
  key: string,
  whenNothingCached?: () => Response,
): Promise<Response> {
  const cache = await deps.caches.open(CACHE_NAME);
  try {
    const response = await deps.fetch(request);
    if (response.ok) await cache.put(key, response.clone());
    return response;
  } catch (error) {
    const cached = await cache.match(key);
    if (cached) return cached;
    if (whenNothingCached) return whenNothingCached();
    throw error;
  }
}

/**
 * Cache first. Built files have a content hash in their name, and icons live in a per-build cache,
 * so a cached copy never goes stale. A page answered in place of a file is never kept or reused.
 */
async function cacheFirst(request: Request, deps: Deps, cacheName: string): Promise<Response> {
  const cache = await deps.caches.open(cacheName);
  const cached = await cache.match(request.url);
  if (cached && !isPage(cached)) return cached;
  const response = await deps.fetch(request);
  if (response.ok && !isPage(response)) await cache.put(request.url, response.clone());
  return response;
}

/**
 * The server answers a missing file with the game page and a 200 (single-page fallback). That
 * happens for a moment during a release, when the new page is out before its files are.
 */
function isPage(response: Response): boolean {
  return (response.headers.get("Content-Type") ?? "").startsWith("text/html");
}

function offlineFallback(): Response {
  return new Response("Offline", { status: 503, headers: { "Content-Type": "text/plain" } });
}

/** Removes caches left behind by older versions of the service worker. */
export async function cleanupOldCaches(caches: CacheStorageLike): Promise<void> {
  const names = await caches.keys();
  const keep = new Set([CACHE_NAME, ICON_CACHE]);
  await Promise.all(names.filter((name) => !keep.has(name)).map((name) => caches.delete(name)));
}

export function isSkipWaitingMessage(data: unknown): boolean {
  return typeof data === "object" && data !== null && (data as { type?: unknown }).type === "SKIP_WAITING";
}
