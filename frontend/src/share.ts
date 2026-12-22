import { menuIcon } from "./icons";
import type { Toast } from "./components/Toasts";

// Sharing the game, docs/design/account.md ACCOUNT-15 to ACCOUNT-17: only the site's own address,
// with no message and nothing about the player.

let open = false;

/** Opens the phone's share sheet, or copies the link where there is none. */
export async function shareGame(onToast: (toast: Toast) => void): Promise<void> {
  if (open) return; // ACCOUNT-16: a second tap while the sheet is open does nothing
  open = true;
  const url = `${window.location.origin}/`;
  const say = (text: string) => onToast({ icon: menuIcon("share"), text });
  try {
    if (typeof navigator.share === "function") {
      await navigator.share({ url });
    } else {
      await navigator.clipboard.writeText(url);
      say("Link copied");
    }
  } catch (err) {
    // Closing the sheet without sharing is not an error.
    if (!(err instanceof DOMException && err.name === "AbortError")) say("Couldn't share");
  } finally {
    open = false;
  }
}
