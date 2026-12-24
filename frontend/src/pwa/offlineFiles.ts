import { OFFLINE_PICTURES } from "../icons";

// OFF-7 (docs/ux/offline.md): this version's own copies of what the offline places need, put where the service worker looks
// for them. Without it the pictures would be gone the first time a new worker takes over with no connection: it empties the
// last version's cache (FE-20), and fills its own only as pictures are asked for.

declare const __ICON_CACHE__: string;
/** The same names as in sw/logic.ts, which the page can't import: they would share a file, and sw.js must import nothing. */
export const SHELL_CACHE = "peachy-shell-v1";
export const PICTURE_CACHE: string = __ICON_CACHE__;
const AT_ONCE = 6;

interface Kept {
  match(url: string): Promise<Response | undefined>;
  put(url: string, response: Response): Promise<void>;
  delete(url: string): Promise<boolean>;
}
export interface KeepDeps {
  caches: { open(name: string): Promise<Kept> } | undefined;
  fetch: (url: string) => Promise<Response>;
  /** The scripts and styles this page runs on. */
  files: () => string[];
}

const pageFiles = () => [...document.querySelectorAll<HTMLScriptElement | HTMLLinkElement>('script[src^="/assets/"], link[href^="/assets/"]')].map((el) => el.getAttribute("src") ?? el.getAttribute("href")!);

/** Keeps what isn't kept yet. Whatever fails is left for the next opening. */
export async function keepForOffline({ caches, fetch, files }: KeepDeps = { caches: globalThis.caches, fetch: (url) => globalThis.fetch(url), files: pageFiles }): Promise<void> {
  if (!caches) return;
  try {
    const shell = await caches.open(SHELL_CACHE);
    const pictures = await caches.open(PICTURE_CACHE);
    // The build in the address gets past the last version's worker, which would answer with its own copy.
    const wanted = [...["/", ...files()].map((url) => ({ cache: shell, url, from: url })), ...OFFLINE_PICTURES.map((url) => ({ cache: pictures, url, from: `${url}?${PICTURE_CACHE}` }))];
    const next = async (): Promise<void> => {
      for (let one = wanted.shift(); one; one = wanted.shift()) {
        if (await one.cache.match(one.url)) continue;
        const response = await fetch(one.from).catch(() => null);
        const page = response?.headers.get("Content-Type")?.startsWith("text/html");
        // Mid-release a missing file is answered with the page (FE-12).
        if (response?.ok && !!page === (one.url === "/")) await one.cache.put(one.url, response);
        if (one.from !== one.url) await one.cache.delete(one.from); // the worker kept it too, under the longer address
      }
    };
    await Promise.all(Array.from({ length: AT_ONCE }, next));
  } catch {
    // No room, or no caches allowed: offline then has what the worker happened to keep.
  }
}
