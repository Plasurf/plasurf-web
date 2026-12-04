"use client";
import { useCallback, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { placeOptions, recordOptions, useMyRecords, usePatchRecord } from "./queries";
import { useAccountId } from "@/features/auth/queries";
import type { MyPlaceEntry, Page, PlaceRecord, RecordPatch } from "@/lib/data/types";

export function useMyRecordIndex() {
  const saved = useMyRecords("saved");
  const recorded = useMyRecords("recorded");
  return useMemo(
    () => Object.fromEntries(
      [...(saved.data?.items ?? []), ...(recorded.data?.items ?? [])]
        .map(({ record }) => [record.placeId, record]),
    ),
    [saved.data, recorded.data],
  );
}

export function useMyPlaceRecord(id: string) {
  const accountId = useAccountId();
  const select = useCallback(
    (page: Page<MyPlaceEntry>) => page.items.find(({ place }) => place.id === id)?.record,
    [id],
  );
  const detail = useQuery({ ...placeOptions(accountId, id), enabled: false, select: (data) => data.myRecord });
  const saved = useQuery({ ...recordOptions(accountId, "saved"), select });
  const recorded = useQuery({ ...recordOptions(accountId, "recorded"), select });
  return {
    record: detail.data ?? recorded.data ?? saved.data,
    pending: !detail.data && (saved.isPending || recorded.isPending),
    error: !detail.data && (saved.error ?? recorded.error),
    retry: () => { void saved.refetch(); void recorded.refetch(); },
  };
}

export function useRecordActions() {
  const { mutateAsync } = usePatchRecord();
  return useCallback((id: string, patch: RecordPatch): Promise<PlaceRecord> => mutateAsync({ id, patch }), [mutateAsync]);
}
