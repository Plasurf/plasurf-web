"use client";

import type { Schema } from "@/lib/api/types";
import { Avatar } from "@/shared/ui/components";
import { useUIStore } from "@/shared/ui/provider";
import { useDecideFollowRequest } from "../queries";
import styles from "./relationships.module.css";

const MESSAGES: Record<Schema["Notification"]["kind"], string> = {
  followerAdded: "나를 팔로우하기 시작했어요.",
  followRequestApproved: "팔로우 요청을 수락했어요.",
  followRequestReceived: "팔로우를 요청했어요.",
};

/** One notification; a received request that can still be decided shows 승인·거절. */
export function NotificationItem({ notification, index }: { notification: Schema["Notification"]; index: number }) {
  const notify = useUIStore((state) => state.notify);
  const decide = useDecideFollowRequest();
  const { actor, followRequestId } = notification;

  async function answer(decision: "approve" | "reject") {
    if (!followRequestId || decide.isPending) return;
    try {
      await decide.mutateAsync({ requestId: followRequestId, decision, profileId: actor?.id });
      notify(decision === "approve" ? "팔로우 요청을 승인했어요." : "팔로우 요청을 거절했어요.");
    } catch (error) {
      notify((error as Error).message, true);
    }
  }

  return (
    <div className="notification-item">
      <Avatar name={actor?.nickname ?? "회원"} photo={actor?.photo} index={index} />
      <div className={styles.notice}>
        <p>
          <strong>{actor?.username ?? "회원"}</strong>님이 {MESSAGES[notification.kind]}
          <small>
            {new Date(notification.createdAt).toLocaleDateString("ko-KR", {
              timeZone: "Asia/Seoul",
              month: "long",
              day: "numeric",
            })}
          </small>
        </p>
        {followRequestId && (
          <div className={styles.decision}>
            <button type="button" className="button" disabled={decide.isPending} onClick={() => void answer("approve")}>
              승인
            </button>
            <button type="button" className="button secondary" disabled={decide.isPending} onClick={() => void answer("reject")}>
              거절
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
