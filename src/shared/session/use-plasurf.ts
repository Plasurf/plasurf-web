"use client";
import { useCallback, useMemo } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useSession } from "@/features/auth/queries";
import { synchronizeSession } from "@/features/auth/session";
import { useMyProfile } from "@/features/profiles/queries";
import { useMyRecords, usePatchRecord } from "@/features/places/queries";
import type { RecordPatch } from "@/lib/api/types";
import { keys } from "@/shared/query/keys";
import { useUIStore } from "@/shared/ui/provider";

// Compatibility facade: state lives in Query, never in a second Context cache.
export function usePlasurf() {
  const client = useQueryClient();
  const session = useSession();
  const profile = useMyProfile();
  const saved = useMyRecords("saved");
  const recorded = useMyRecords("recorded");
  const mutation = usePatchRecord();
  const notify = useUIStore((state) => state.notify);
  const resetUI = useUIStore((state) => state.reset);
  const records = useMemo(
    () =>
      Object.fromEntries(
        [...(saved.data?.items ?? []), ...(recorded.data?.items ?? [])].map(
          (item) => [item.record.placeId, item.record],
        ),
      ),
    [saved.data, recorded.data],
  );
  const refresh = useCallback(async () => {
    const previous = client.getQueryData(keys.session);
    const current = await synchronizeSession(client);
    if (previous !== current) resetUI();
    if (current.state === "authenticated")
      await client.invalidateQueries({
        queryKey: keys.account(current.accountId),
      });
    return current;
  }, [client, resetUI]);
  const patchRecord = useCallback(
    (id: string, patch: RecordPatch) => mutation.mutateAsync({ id, patch }),
    [mutation.mutateAsync],
  );
  const authenticated = session.data?.state === "authenticated";
  const error =
    (!session.data && session.error) ||
    (authenticated &&
      ((!profile.data && profile.error) ||
        (!saved.data && saved.error) ||
        (!recorded.data && recorded.error))) ||
    null;
  return {
    ready:
      !!session.data &&
      (!authenticated || !!(profile.data && saved.data && recorded.data)),
    session: session.data ?? { state: "anonymous" as const },
    profile: profile.data ?? null,
    records,
    refresh,
    patchRecord,
    notify,
    error,
  };
}
