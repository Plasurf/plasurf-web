"use client";
import { useRouter } from "next/navigation";

// The page shown before this one in this tab, when the app itself moved here
// (null after a reload or a page opened from outside). AppShell notes each path.
let current: string | null = null;
let previous: string | null = null;

export function notePath(path: string) {
  if (path === current) return;
  previous = current;
  current = path;
}

/**
 * Leaving an editor: back to where it was opened from (so Back does not open
 * it again), or to `fallback` when it was opened directly.
 */
export function useLeave(fallback: string) {
  const router = useRouter();
  return () => (previous ? router.back() : router.replace(fallback));
}
