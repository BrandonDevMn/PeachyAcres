// The loading screen on a cold start (docs/ux/design-system.md DS-16). It matches the iOS
// launch picture: full-screen peach with the app icon, so opening the game looks like one step.
export default function LoadingScreen() {
  return (
    <div
      data-testid="loading-screen"
      className="fixed inset-0 z-30 flex flex-col items-center bg-peach-600 pt-[calc(42*var(--vh,1vh)-56px)] text-white"
    >
      <img src="/icon-512.png" alt="" width={112} height={112} className="h-28 w-28 rounded-[22%] shadow-lg" />
      <h1 className="mt-5 text-2xl font-bold">Peachy Acres</h1>
      <span aria-hidden="true" className="mt-6 h-6 w-6 animate-spin rounded-full border-[3px] border-white/40 border-t-white" />
      <p role="status" className="mt-3 text-sm text-white/80">
        Checking the farm gate...
      </p>
    </div>
  );
}
