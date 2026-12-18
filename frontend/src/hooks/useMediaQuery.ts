import { useEffect, useState } from "react";

/** Tracks a CSS media query. Reports false where the browser cannot evaluate media queries. */
export function useMediaQuery(query: string): boolean {
  const supported = typeof window.matchMedia === "function";
  const [matches, setMatches] = useState(() => (supported ? window.matchMedia(query).matches : false));

  useEffect(() => {
    if (!supported) return;
    const list = window.matchMedia(query);
    const onChange = (event: { matches: boolean }) => setMatches(event.matches);
    setMatches(list.matches);
    list.addEventListener("change", onChange);
    return () => list.removeEventListener("change", onChange);
  }, [query, supported]);

  return matches;
}
