"use client";
import { useFollowProfile } from "@/features/profiles/queries";
import type { Schema } from "@/lib/api/types";
import { useUIStore } from "@/shared/ui/provider";
import { useCloseFriends, useDecideFollowRequest, useSetCloseFriend } from "./queries";

/**
 * Everything the follow button needs for one profile: follow / unfollow, a
 * pending request to a private profile (cancel), and the close friend toggle.
 */
export function useFollowActions(profileId: string, details: Schema["OtherProfile"] | undefined) {
  const notify = useUIStore((state) => state.notify);
  const follow = useFollowProfile();
  const decide = useDecideFollowRequest();
  const setCloseFriend = useSetCloseFriend();
  const closeFriends = useCloseFriends(!!details?.viewer?.following);
  const viewer = details?.viewer;
  const following = !!viewer?.following;
  const requestId = viewer?.outgoingRequestId ?? null;
  const closeFriend = !!closeFriends.data?.items.some(({ id }) => id === profileId);
  const busy = follow.isPending || decide.isPending || setCloseFriend.isPending;
  const error = (follow.error ?? decide.error ?? setCloseFriend.error)?.message ?? "";

  async function attempt(run: () => Promise<void>) {
    if (busy) return;
    try {
      await run();
    } catch {
      /* The error is shown next to the button. */
    }
  }

  return {
    following,
    requested: !!requestId,
    closeFriend,
    busy,
    error,
    onToggleFollow: () => attempt(async () => {
      const person = await follow.mutateAsync({ profileId, follow: !following });
      notify(following ? "팔로우를 해제했어요." : person.viewer?.outgoingRequestId
        ? "팔로우를 요청했어요. 승인되면 기록을 볼 수 있어요."
        : "팔로우했어요.");
    }),
    onCancelRequest: () => attempt(async () => {
      if (!requestId) return;
      await decide.mutateAsync({ id: requestId, decision: "cancel" });
      notify("팔로우 요청을 취소했어요.");
    }),
    onToggleCloseFriend: () => attempt(async () => {
      await setCloseFriend.mutateAsync({ id: profileId, closeFriend: !closeFriend });
      notify(closeFriend ? "친한 친구에서 뺐어요." : "친한 친구로 지정했어요.");
    }),
  };
}
