import { BUILD_INFO } from "@shared/build-info";
import { getBuildInfo } from "../api";

// The Updater's check, docs/ux/misc.md (MISC-7). The server and the page of one release carry the same
// commit (FE-19), so a different one on the server means there's a newer game to load.

interface WorkerLike {
  state: string;
  postMessage(message: unknown): void;
  addEventListener(type: "statechange", listener: () => void): void;
}
interface RegistrationLike {
  waiting: WorkerLike | null;
  installing: WorkerLike | null;
  update(): Promise<unknown>;
}

/** How long a new version may take to download before the page is loaded again anyway. */
export const INSTALL_WAIT_MS = 20_000;
/** A new worker that takes over reloads the page (FE-14); this is for when it doesn't. */
export const TAKEOVER_WAIT_MS = 4_000;

/** Settles once the worker is installed, has failed, or has taken too long. */
const settled = (worker: WorkerLike) =>
  new Promise<void>((resolve) => {
    if (worker.state !== "installing") return resolve();
    worker.addEventListener("statechange", () => resolve());
    window.setTimeout(resolve, INSTALL_WAIT_MS);
  });

/**
 * Looks for a newer version and puts it in place: "updating" means the game is about to start again.
 * Throws when the server can't be reached.
 */
export async function checkForUpdate({
  onFound = () => {},
  running = BUILD_INFO.commit,
  registration = () => navigator.serviceWorker?.getRegistration() as Promise<RegistrationLike | undefined> | undefined,
  reload = () => window.location.reload(),
}: {
  onFound?: () => void;
  running?: string;
  registration?: () => Promise<RegistrationLike | undefined> | undefined;
  reload?: () => void;
} = {}): Promise<"latest" | "updating"> {
  const server = await getBuildInfo();
  const worker = await Promise.resolve(registration()).catch(() => undefined);
  // A new version can already be here, waiting for the game to be closed (its pictures wait with it).
  if (server.commit === running && !worker?.waiting) return "latest";
  onFound();
  if (worker) {
    if (!worker.waiting) await worker.update().catch(() => {});
    if (worker.installing) await settled(worker.installing);
    if (worker.waiting) {
      worker.waiting.postMessage({ type: "SKIP_WAITING" });
      window.setTimeout(reload, TAKEOVER_WAIT_MS);
      return "updating";
    }
  }
  reload(); // pages are network first (FE-12), so this alone brings the new one
  return "updating";
}
