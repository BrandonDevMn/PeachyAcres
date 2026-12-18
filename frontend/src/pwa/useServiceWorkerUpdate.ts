import { useEffect, useState } from "react";
import { registerServiceWorker } from "./register";

/**
 * Registers the service worker in production builds. Returns a function that activates a
 * waiting new version, or null when there is no update to offer.
 */
export function useServiceWorkerUpdate(): (() => void) | null {
  const [apply, setApply] = useState<(() => void) | null>(null);

  useEffect(() => {
    if (!import.meta.env.PROD) return;
    void registerServiceWorker({ onUpdate: (fn) => setApply(() => fn) });
  }, []);

  return apply;
}
