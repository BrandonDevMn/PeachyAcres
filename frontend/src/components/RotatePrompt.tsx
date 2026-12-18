import { useMediaQuery } from "../hooks/useMediaQuery";

// Touch phones turned sideways only. Desktop windows are wider than tall and must never see
// this, so it needs a coarse pointer and a short screen (an iPhone 17 Pro Max is 440 points
// tall in landscape; iPads and laptops are taller).
const SIDEWAYS_PHONE = "(orientation: landscape) and (pointer: coarse) and (max-height: 600px)";

export default function RotatePrompt() {
  const sideways = useMediaQuery(SIDEWAYS_PHONE);
  if (!sideways) return null;

  return (
    <div
      role="alert"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-2 bg-cream p-8 text-center text-bark"
    >
      <p className="text-2xl font-bold">Please rotate your phone</p>
      <p className="text-stone-600">Peachy Acres is played upright.</p>
    </div>
  );
}
