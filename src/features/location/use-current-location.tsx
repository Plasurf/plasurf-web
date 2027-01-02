"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAccountId } from "@/features/auth/queries";
import { LoginPrompt } from "@/features/auth/components/login-prompt";
import type { Place } from "@/lib/data/types";
import { useUIStore } from "@/shared/ui/provider";
import { LocationConsentDialog } from "./components/location-consent-dialog";
import { locationConsentOptions, useLocationConsentState } from "./queries";

/**
 * idle: not asked (the map opens without it). checking: reading my consent.
 * pending: waiting for the browser. The rest are the browser's answer.
 */
export type LocationStatus = "idle" | "checking" | "pending" | "ready" | "denied" | "unavailable";

type Location = {
  status: LocationStatus;
  position?: Place["position"];
};

/** How long to wait for a location before going on without it. */
const PROMPT_WAIT_MS = 10_000;

/**
 * The device location, only when the member asks for it (policy: 현재 위치
 * 이용): guests are offered login; members first confirm the location terms in
 * effect, then the browser is asked, even when it already allows it. Opening a
 * map asks nothing. A withdrawn consent (account settings), another account or
 * signing out drops the location.
 *
 * Render `overlay`: the login prompt or the consent dialog.
 */
export function useCurrentLocation() {
  const accountId = useAccountId();
  const client = useQueryClient();
  const notify = useUIStore((state) => state.notify);
  const consent = useLocationConsentState();
  const [location, setLocation] = useState<Location>({ status: "idle" });
  const [prompt, setPrompt] = useState<"login" | "consent" | null>(null);
  const [attempt, setAttempt] = useState(0);
  // The account whose consent this location was asked under. It stands until
  // the account changes or its consent is known to be gone.
  const [grantedFor, setGrantedFor] = useState<string | null>(null);
  const allowed = !!accountId && grantedFor === accountId && consent?.consented !== false;
  if (!allowed && (grantedFor !== null || location.status === "pending" || location.status === "ready")) {
    setGrantedFor(null);
    setAttempt(0);
    setLocation({ status: "idle" });
  }

  useEffect(() => {
    if (!attempt || !navigator.geolocation) return;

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

  function start(account: string) {
    setGrantedFor(account);
    if (!navigator.geolocation) {
      setLocation({ status: "unavailable" });
      return;
    }
    setLocation((current) => ({ ...current, status: "pending" }));
    setAttempt((current) => current + 1);
  }

  async function locate() {
    if (!accountId) {
      setPrompt("login");
      return;
    }
    if (allowed) {
      start(accountId);
      return;
    }
    setLocation({ status: "checking" });
    try {
      // Always read it afresh: the terms or the consent may have changed elsewhere.
      const state = await client.fetchQuery({ ...locationConsentOptions(accountId), staleTime: 0 });
      if (state.consented) {
        start(accountId);
      } else {
        setLocation({ status: "idle" });
        setPrompt("consent");
      }
    } catch (error) {
      setLocation({ status: "idle" });
      notify((error as Error).message, true);
    }
  }

  let overlay: ReactNode = null;
  if (prompt === "login") {
    overlay = <LoginPrompt action="현재 위치로 둘러보세요" onClose={() => setPrompt(null)} />;
  } else if (prompt === "consent" && accountId) {
    overlay = (
      <LocationConsentDialog
        onAccepted={() => {
          setPrompt(null);
          start(accountId);
        }}
        onClose={() => setPrompt(null)}
      />
    );
  }

  return {
    status: location.status,
    position: allowed ? location.position : undefined,
    locate: () => void locate(),
    overlay,
  };
}
