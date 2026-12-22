/**
 * Opens the game again from the start, docs/design/account.md: after logging out, or when another
 * farmer plays. A whole new page, so nothing of the last farmer's can be left on it.
 */
export function restart(): void {
  window.location.reload();
}
