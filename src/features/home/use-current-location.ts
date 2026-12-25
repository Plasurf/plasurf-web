"use client";

import { useEffect, useState } from "react";
import type { Place } from "@/lib/data/types";

type Location = {
  status: "pending" | "ready" | "denied" | "unavailable";
  position?: Place["position"];
};

/** How long to wait for a location before going on without it. */
const PROMPT_WAIT_MS = 10_000;

export function useCurrentLocation() {
  const [location, setLocation] = useState<Location>(() =>
    typeof navigator !== "undefined" && !navigator.geolocation ? { status: "unavailable" } : { status: "pending" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!navigator.geolocation) return;

    let active = true;
    // The browser's timeout starts only once the permission is answered; a
    // prompt left open must not keep the screens waiting. A later answer still lands.
    const unanswered = window.setTimeout(() => {
      if (active) setLocation((current) => (current.status === "pending" ? { ...current, status: "unavailable" } : current));
    }, PROMPT_WAIT_MS);
    navigator.geolocation.getCurrentPosition(
      ({ coords: { latitude, longitude } }) => {
        if (active) setLocation({ status: "ready", position: { latitude, longitude } });
      },
      ({ code }) => {
        if (active) {
          setLocation((current) => ({
            ...current,
            status: code === GeolocationPositionError.PERMISSION_DENIED ? "denied" : "unavailable",
          }));
        }
      },
      { timeout: 8000, maximumAge: 30000 },
    );

    return () => {
      active = false;
      window.clearTimeout(unanswered);
    };
  }, [attempt]);

  function locate() {
    setLocation((current) => ({ ...current, status: "pending" }));
    setAttempt((current) => current + 1);
  }

  return { ...location, locate };
}
