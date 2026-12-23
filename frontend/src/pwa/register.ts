// Registers the service worker, and starts the game again once a new version takes over.
// See docs/tech/frontend.md FE-14. The Updater asks for new versions (updater.ts).

export interface NavigatorLike {
  serviceWorker?: {
    controller: unknown;
    register(url: string): Promise<unknown>;
    addEventListener(type: "controllerchange", listener: () => void): void;
  };
}

export function reloadPage(): void {
  window.location.reload();
}

export async function registerServiceWorker({
  nav = navigator as NavigatorLike,
  reload = reloadPage,
}: { nav?: NavigatorLike; reload?: () => void } = {}): Promise<void> {
  const sw = nav.serviceWorker;
  if (!sw) return;

  // Only reload on a handover from an older version, not when the very first worker
  // takes control of the page.
  const hadController = Boolean(sw.controller);
  sw.addEventListener("controllerchange", () => {
    if (hadController) reload();
  });
  await sw.register("/sw.js");
}
