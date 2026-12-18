export default function UpdateBanner({ onReload }: { onReload: () => void }) {
  return (
    <div role="status" className="mb-3 flex items-center gap-3 rounded-xl bg-peach-100 p-3 text-sm">
      <p className="flex-1">A new version is ready.</p>
      <button
        type="button"
        onClick={onReload}
        className="min-h-11 min-w-11 rounded-lg bg-peach-600 px-4 font-semibold text-white"
      >
        Reload
      </button>
    </div>
  );
}
