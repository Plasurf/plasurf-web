"use client";

import { useEffect, useState } from "react";
import type { Place } from "@/lib/data/types";

type Location = {
  status: "pending" | "ready" | "denied" | "unavailable";
  position?: Place["position"];
};

export function useCurrentLocation() {
  const [location, setLocation] = useState<Location>(() =>
    typeof navigator !== "undefined" && !navigator.geolocation ? { status: "unavailable" } : { status: "pending" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!navigator.geolocation) return;

    let active = true;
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

    return () => { active = false; };
  }, [attempt]);

  function locate() {
    setLocation((current) => ({ ...current, status: "pending" }));
    setAttempt((current) => current + 1);
  }

  return { ...location, locate };
}
