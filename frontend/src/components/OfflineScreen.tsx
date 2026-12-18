export default function OfflineScreen({ onRetry }: { onRetry: () => void }) {
  return (
    <section className="flex h-full flex-col items-center justify-center gap-4 text-center">
      <h2 className="text-2xl font-bold">Can't reach the farm</h2>
      <p className="text-stone-600">Check your connection and try again.</p>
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
