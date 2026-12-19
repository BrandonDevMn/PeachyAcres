import { browserSupportsWebAuthn } from "@simplewebauthn/browser";
import { useState } from "react";
import { PasskeyRejectedError, createFarm, signIn } from "../api";
import Wordmark from "./Wordmark";

// The sign-in screen, docs/specs/002-passkey-sign-in.md. Shown inside the app shell to an
// installed app, a desktop or localhost that is not signed in.

export const MESSAGES = {
  cancelled: "Sign-in was cancelled.",
  rejected: "That passkey didn't work. Try again or create a farm.",
  unsupported: "This device can't use passkeys.",
} as const;

type Outcome = "ok" | "offline" | keyof typeof MESSAGES;

/** Sorts a failed sign-in into what the player is told (rule 7). */
export function outcomeOf(error: unknown): Outcome {
  if (error instanceof PasskeyRejectedError) return "rejected";
  if (error instanceof Error && (error.name === "NotAllowedError" || error.name === "AbortError")) return "cancelled";
  if (error instanceof TypeError) return "offline"; // fetch could not reach the server
  return "rejected";
}

export default function SignInScreen({ onSignedIn, onOffline }: { onSignedIn: () => void; onOffline: () => void }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const run = async (action: () => Promise<void>) => {
    if (busy) return;
    if (!browserSupportsWebAuthn()) {
      setMessage(MESSAGES.unsupported);
      return;
    }
    setBusy(true);
    setMessage(null);
    let outcome: Outcome = "ok";
    try {
      await action();
    } catch (error) {
      outcome = outcomeOf(error);
    }
    // On success the buttons stay busy until the next screen takes over (spec 014 rule 2).
    if (outcome === "ok") {
      onSignedIn();
      return;
    }
    setBusy(false);
    if (outcome === "offline") onOffline();
    else setMessage(MESSAGES[outcome]);
  };

  const button =
    "min-h-11 min-w-11 w-full rounded-xl px-6 text-base font-semibold disabled:opacity-50";

  return (
    <section className="flex h-full flex-col items-center gap-6 pt-6 text-center">
      {/* Spec 034 rule 1: the welcome. */}
      <Wordmark />
      <h2 className="font-rounded text-2xl font-bold">Welcome to your new farm.</h2>
      <img src="/icon-512.png" alt="" width={112} height={112} className="h-28 w-28 rounded-[22%] shadow-md" />
      <div className="mt-auto flex w-full flex-col gap-3 pb-4">
        {message && (
          <p role="alert" className="text-peach-600">
            {message}
          </p>
        )}
        <button
          type="button"
          disabled={busy}
          onClick={() => run(createFarm)}
          className={`${button} bg-peach-600 text-white active:bg-peach-500`}
        >
          Create my farm
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => run(signIn)}
          className={`${button} border-2 border-peach-600 bg-white text-peach-600`}
        >
          Sign in
        </button>
        <p className="text-sm text-stone-600">
          No email or password. Your farm is saved with Face ID or your fingerprint, on this device.
        </p>
      </div>
    </section>
  );
}
