"use client";

import { useSyncExternalStore } from "react";

const mobileQuery = "(max-width: 767px)";

function subscribe(onChange: () => void) {
  const media = window.matchMedia(mobileQuery);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

/** True below the mobile breakpoint (false during server rendering). */
export function useMobileViewport() {
  return useSyncExternalStore(subscribe, () => window.matchMedia(mobileQuery).matches, () => false);
}
