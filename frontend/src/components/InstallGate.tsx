import { isIos } from "../pwa/install";

const IPHONE_STEPS = [
  "Open this page in Safari. If it is open inside another app, use that app's Open in Browser option.",
  "Tap the Share button.",
  "Tap Add to Home Screen.",
  "Keep Open as Web App switched on, then tap Add.",
  "Open Peachy Acres from your Home Screen.",
];

const ANDROID_STEPS = [
  "Open this page in Chrome.",
  "Tap the menu (the three dots).",
  "Tap Install app (or Add to Home screen), then confirm.",
  "Open Peachy Acres from your Home screen.",
];

// Shown on phones that are not running the game as an installed app. It has no buttons: the
// only way forward is to install. It scrolls by itself because the page is locked to the screen.
export default function InstallGate() {
  const steps = isIos(window.navigator.userAgent) ? IPHONE_STEPS : ANDROID_STEPS;

  return (
    <main className="fixed inset-0 overflow-y-auto overscroll-contain bg-cream px-6 pt-[calc(env(safe-area-inset-top)+2rem)] pb-[calc(env(safe-area-inset-bottom)+2rem)] text-bark">
      <img
        src="/icon-512.png"
        alt=""
        width={112}
        height={112}
        className="mx-auto mb-6 block h-28 w-28 rounded-[22%] shadow-md"
      />
      <h1 className="text-center text-3xl font-bold text-peach-600">Peachy Acres plays as an app</h1>
      <p className="mt-3 text-center text-stone-700">
        Add it to your Home Screen, then open it from there. Here is how:
      </p>
      <ol className="mt-6 list-decimal space-y-3 pl-6 text-lg">
        {steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
    </main>
  );
}
