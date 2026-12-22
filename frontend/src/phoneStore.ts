// Small things kept on this phone only, docs/ux/misc.md and docs/design/casino.md: the life total and
// an unfinished solitaire game. If the phone refuses storage they last until the app closes.

const memory = new Map<string, string>();

export function readPhone<T>(key: string): T | null {
  let text: string | null = memory.get(key) ?? null;
  try {
    text = window.localStorage.getItem(key) ?? text;
  } catch {
    // No storage: what this visit remembers.
  }
  try {
    return text === null ? null : (JSON.parse(text) as T);
  } catch {
    return null;
  }
}

/** Keeps a value; null forgets it. */
export function writePhone(key: string, value: unknown): void {
  memory.delete(key);
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    if (value !== null) memory.set(key, JSON.stringify(value));
  }
}
