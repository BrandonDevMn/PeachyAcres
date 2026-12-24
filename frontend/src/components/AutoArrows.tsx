/** The two arrows of Auto (ACT-15, BATTLEUI-7), which turn while it's on, and of Handle all (TODO-8), which turn faster. They point clockwise, the way they turn. */
export default function AutoArrows({ turning, quick = false }: { turning: boolean; quick?: boolean }) {
  return (
    <svg data-testid="auto-arrows" aria-hidden="true" viewBox="0 0 24 24" width={24} height={24} fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" className={turning ? "auto-turn" : ""} style={quick ? { animationDuration: "1s" } : undefined}>
      <path d="M4 11a8 8 0 0 1 14.5-3.5L20 9M20 4v5h-5M20 13a8 8 0 0 1-14.5 3.5L4 15M4 20v-5h5" />
    </svg>
  );
}
