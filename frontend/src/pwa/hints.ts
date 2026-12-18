// The one-time "Tap to see your page" hint, docs/specs/015-tap-hints.md. Saved on the device only
// (rule 4); if storage fails the hint just lasts for the session (edge cases).

export const YOUR_PAGE_HINT_KEY = "peachy:hint:your-page";

export function hintSeen(storage: () => Storage = () => window.localStorage): boolean {
  try {
    return storage().getItem(YOUR_PAGE_HINT_KEY) === "seen";
  } catch {
    return false;
  }
}

export function markHintSeen(storage: () => Storage = () => window.localStorage): void {
  try {
    storage().setItem(YOUR_PAGE_HINT_KEY, "seen");
  } catch {
    // Nothing to do: the hint stays hidden for this session anyway.
  }
}
