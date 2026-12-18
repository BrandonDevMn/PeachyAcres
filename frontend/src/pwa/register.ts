// Registers the service worker and tells the app when a new version is waiting.
// See docs/specs/001-mobile-pwa.md, rule 8 and AC-10.

interface WorkerLike {
  state: string;
  postMessage(message: unknown): void;
  addEventListener(type: "statechange", listener: () => void): void;
}

interface RegistrationLike {
  waiting: WorkerLike | null;
  installing: WorkerLike | null;
  addEventListener(type: "updatefound", listener: () => void): void;
}

export interface NavigatorLike {
  serviceWorker?: {
    controller: unknown;
    register(url: string): Promise<RegistrationLike>;
    addEventListener(type: "controllerchange", listener: () => void): void;
  };
}

export interface RegisterOptions {
  /** Called when a new version is waiting. Calling `apply` activates it. */
  onUpdate: (apply: () => void) => void;
  nav?: NavigatorLike;
  reload?: () => void;
}

export function reloadPage(): void {
  window.location.reload();
}

export async function registerServiceWorker({
  onUpdate,
  nav = navigator as NavigatorLike,
  reload = reloadPage,
}: RegisterOptions): Promise<void> {
  const sw = nav.serviceWorker;
  if (!sw) return;

  // Only reload on a handover from an older version, not when the very first worker
  // takes control of the page.
  const hadController = Boolean(sw.controller);

  const offer = (worker: WorkerLike) => {
    if (hadController) onUpdate(() => worker.postMessage({ type: "SKIP_WAITING" }));
  };

  const registration = await sw.register("/sw.js");

  if (registration.waiting) offer(registration.waiting);

  registration.addEventListener("updatefound", () => {
    const incoming = registration.installing;
    if (!incoming) return;
    incoming.addEventListener("statechange", () => {
      if (incoming.state === "installed") offer(incoming);
    });
  });

  sw.addEventListener("controllerchange", () => {
    if (hadController) reload();
  });
}
