// "Can't reach the farm" by default; spec 013 reuses it for "Slow down a little."
export default function OfflineScreen({
  onRetry,
  title = "Can't reach the farm",
  message = "Check your connection and try again.",
}: {
  onRetry: () => void;
  title?: string;
  message?: string;
}) {
  return (
    <section className="flex h-full flex-col items-center justify-center gap-4 text-center">
      <h2 className="text-2xl font-bold">{title}</h2>
      <p className="text-stone-600">{message}</p>
      <button
        type="button"
        onClick={onRetry}
        className="min-h-11 min-w-11 rounded-xl bg-peach-600 px-6 text-base font-semibold text-white active:bg-peach-500"
      >
        Try again
      </button>
    </section>
  );
}
