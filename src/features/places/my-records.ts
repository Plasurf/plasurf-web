"use client";
import { useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import { placeOptions, usePatchRecord } from "./queries";
import { useAccountId } from "@/features/auth/queries";
import { records } from "@/lib/data/records";
import type { PlaceRecord, RecordPatch } from "@/lib/data/types";
import { keys } from "@/shared/query/keys";

/**
 * My record of one place: from the place's detail when it is loaded
 * (`myRecord`), else its own request (GET /me/place-records/{placeId}).
 * Cards that already know whether I saved the place (`viewer.savedByMe`,
 * passed as `savedByMe`) ask nothing until I change the record.
 */
export function useMyPlaceRecord(id: string, { savedByMe }: { savedByMe?: boolean } = {}) {
  const accountId = useAccountId();
  const detail = useQuery({ ...placeOptions(accountId, id), enabled: false, select: (data) => data.myRecord });
  const enabled = !!accountId && !!id && detail.data === undefined && savedByMe === undefined;
  const own = useQuery({
    queryKey: keys.myPlaceRecord(accountId, id),
    queryFn: () => records.get(id),
    enabled,
  });
  const record = detail.data ?? own.data;
  return {
    record,
    /** Saved now: the record when known, else what the card was told. */
    saved: record ? record.saved : !!savedByMe,
    pending: !record && enabled && own.isPending,
    error: !record && enabled ? own.error : null,
    retry: () => void own.refetch(),
  };
}

export function useRecordActions() {
  const { mutateAsync } = usePatchRecord();
  return useCallback((id: string, patch: RecordPatch): Promise<PlaceRecord> => mutateAsync({ id, patch }), [mutateAsync]);
}
