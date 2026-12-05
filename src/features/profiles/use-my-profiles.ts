"use client";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useAccountId } from "@/features/auth/queries";
import { useRefreshSession } from "@/features/auth/hooks";
import { accounts } from "@/lib/data/accounts";
import { profiles } from "@/lib/data/profiles";
import { keys } from "@/shared/query/keys";
import { useUIStore } from "@/shared/ui/provider";

/** My account's profiles (policy: 여러 프로필 사용). */
export function useMyProfiles(enabled = true) {
  return useQuery({ queryKey: keys.myProfiles(useAccountId()), queryFn: () => profiles.mine(), enabled });
}

/**
 * Makes this tab act as another profile: a new token, a fresh session
 * (every cache belongs to a profile) and the profile page.
 */
export function useSwitchProfile() {
  const refresh = useRefreshSession();
  const router = useRouter();
  const notify = useUIStore((state) => state.notify);
  return async (profileId: string, username: string) => {
    await accounts.switchProfile(profileId);
    await refresh();
    notify(`@${username} 프로필로 전환했어요.`);
    router.replace("/profile");
  };
}
