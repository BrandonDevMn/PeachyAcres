// What the server last said this session (docs/ux/design-system.md DS-15): pages open with it at
// once and refresh in place. Only for showing: every action still waits for a fresh answer.

const last = new Map<string, unknown>();

export function known<T>(key: string): T | null {
  return (last.get(key) as T | undefined) ?? null;
}

export function remember<T>(key: string, value: T): T {
  last.set(key, value);
  return value;
}

/** "Delete everything" forgets it all. */
export function forgetKnown(): void {
  last.clear();
}
