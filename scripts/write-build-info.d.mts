// Types for scripts/write-build-info.mjs, so the frontend tests can import it.
export function stampFor(env: Record<string, string | undefined>, now?: Date): { time: string; commit: string } | null;
export function fileFor(stamp: { time: string; commit: string }): string;
