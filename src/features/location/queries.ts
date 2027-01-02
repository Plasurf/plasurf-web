"use client";

import { queryOptions, useQuery } from "@tanstack/react-query";
import { useAccountId } from "@/features/auth/queries";
import { accounts } from "@/lib/data/accounts";
import { keys } from "@/shared/query/keys";

export const locationConsentOptions = (accountId: string | null) =>
  queryOptions({ queryKey: keys.locationConsent(accountId), queryFn: accounts.locationConsent });

/** My account's consent, reading it when `enabled` (account settings). */
export function useLocationConsent(enabled: boolean) {
  const accountId = useAccountId();
  return useQuery({ ...locationConsentOptions(accountId), enabled: enabled && !!accountId });
}

/**
 * The consent as last read anywhere in this tab, without reading it: maps
 * follow a withdrawal made in account settings.
 */
export function useLocationConsentState() {
  return useLocationConsent(false).data;
}
