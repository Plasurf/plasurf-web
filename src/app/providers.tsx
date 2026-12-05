"use client";
import { useAuthState } from "@/features/auth/hooks";

import { useEffect, useState, type ReactNode } from "react";
import { QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import { synchronizeSession } from "@/features/auth/session";
import { MockPanel, mockPanelEnabled } from "@/dev/mock-panel";
import { runMock } from "@/lib/data/mock";
import { createQueryClient } from "@/shared/query/client";
import { sessionScope } from "@/shared/query/account";
import { isAccountQuery, isOtherAccountQuery, keys } from "@/shared/query/keys";
import { UIStoreProvider, useUIStore } from "@/shared/ui/provider";

export function PlasurfProvider({ children }: { children: ReactNode }) {
  const [client] = useState(createQueryClient);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    // Opens the in-browser store (client only: it lives in localStorage).
    runMock(() => undefined)
      .then(() => {
        if (active) setReady(true);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [retry]);
  if (!ready)
    return (
      <div className="full-loading">
        <img
          className="plasurf-logo"
          src="/brand/logo.svg"
          alt="Plasurf"
          width={150}
          height={45}
        />
        <p role={error ? "alert" : "status"}>
          {error || "나의 장소를 불러오는 중"}
        </p>
        {error && (
          <button
            className="button secondary"
            onClick={() => {
              setError("");
              setRetry((value) => value + 1);
            }}
          >
            다시 시도
          </button>
        )}
      </div>
    );
  return (
    <QueryClientProvider client={client}>
      <UIStoreProvider>
        <SessionLifecycle>{children}</SessionLifecycle>
        {mockPanelEnabled && <MockPanel />}
      </UIStoreProvider>
    </QueryClientProvider>
  );
}

function SessionLifecycle({ children }: { children: ReactNode }) {
  const client = useQueryClient();
  const { error, session } = useAuthState();
  // The cache scope: one per acting profile.
  const accountId = sessionScope(session);
  const resetUI = useUIStore((state) => state.reset);
  useEffect(() => {
    client.removeQueries({ predicate: isOtherAccountQuery(accountId) });
  }, [client, accountId]);
  useEffect(() => {
    const expired = () => {
      resetUI();
      void synchronizeSession(client).catch(() => {
        client.removeQueries({
          predicate: isAccountQuery,
        });
        client.setQueryData(keys.session, { state: "anonymous" });
      });
    };
    window.addEventListener("plasurf:session-expired", expired);
    return () => window.removeEventListener("plasurf:session-expired", expired);
  }, [client, resetUI]);
  if (error)
    return (
      <div className="full-loading">
        <p role="alert">{error.message}</p>
        <button
          className="button secondary"
          onClick={() => void client.invalidateQueries()}
        >
          다시 시도
        </button>
      </div>
    );
  return children;
}
