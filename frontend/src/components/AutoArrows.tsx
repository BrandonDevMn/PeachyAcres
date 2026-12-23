/** The two arrows of Auto (ACT-15, BATTLEUI-7), which turn while it's on, and of Handle all (TODO-8), which turn faster. */
export default function AutoArrows({ turning, quick = false }: { turning: boolean; quick?: boolean }) {
  return (
    <svg data-testid="auto-arrows" aria-hidden="true" viewBox="0 0 24 24" width={24} height={24} fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" className={turning ? "auto-turn" : ""} style={quick ? { animationDuration: "1s" } : undefined}>
      <path d="M20 11a8 8 0 0 0-14.5-3.5L4 9M4 4v5h5M4 13a8 8 0 0 0 14.5 3.5L20 15M20 20v-5h-5" />
    </svg>
  );
}
