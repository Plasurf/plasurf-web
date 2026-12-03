"use client";
import { useUIStore } from "@/shared/ui/provider";
import { useDecideFollowRequest, useFollow, useRelationship, useSetCloseFriend } from "./queries";

/**
 * Everything the follow button needs for one profile: follow / unfollow, a
 * pending request to a private profile (cancel), and the close friend toggle.
 */
export function useFollowActions(profileId: string) {
  const notify = useUIStore((state) => state.notify);
  const relationship = useRelationship(profileId);
  const follow = useFollow();
  const decide = useDecideFollowRequest();
  const setCloseFriend = useSetCloseFriend();
  const state = relationship.data;
  const following = state?.follow === "following";
  const busy = follow.isPending || decide.isPending || setCloseFriend.isPending;
  const error = (relationship.error ?? follow.error ?? decide.error ?? setCloseFriend.error)?.message ?? "";

  async function attempt(run: () => Promise<void>) {
    if (busy || !state) return;
    try {
      await run();
    } catch {
      /* The error is shown next to the button. */
    }
  }

  return {
    following,
    requested: state?.follow === "requested",
    closeFriend: !!state?.closeFriend,
    blocked: !!state?.blocked,
    loading: relationship.isPending,
    busy,
    error,
    onToggleFollow: () => attempt(async () => {
      const result = await follow.mutateAsync({ profileId, follow: !following });
      notify(following ? "팔로우를 해제했어요." : result === "requested"
        ? "팔로우를 요청했어요. 승인되면 기록을 볼 수 있어요."
        : "팔로우했어요.");
    }),
    onCancelRequest: () => attempt(async () => {
      if (!state?.requestId) return;
      await decide.mutateAsync({ requestId: state.requestId, decision: "cancel", profileId });
      notify("팔로우 요청을 취소했어요.");
    }),
    onToggleCloseFriend: () => attempt(async () => {
      await setCloseFriend.mutateAsync({ profileId, closeFriend: !state?.closeFriend });
      notify(state?.closeFriend ? "친한 친구에서 뺐어요." : "친한 친구로 지정했어요.");
    }),
  };
}
