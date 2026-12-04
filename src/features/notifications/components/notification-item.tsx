"use client";

import { routes } from "@/shared/routes";
import Link from "next/link";
import type { Notification, NotificationKind } from "@/lib/data/types";
import { useDecideFollowRequest } from "@/features/relationships/queries";
import { Avatar } from "@/shared/ui/components";
import { useUIStore } from "@/shared/ui/provider";
import { useOpenNotification } from "../queries";
import styles from "./notifications.module.css";
import { formatMonthDay } from "@/shared/ui/format";

const MESSAGES: Record<NotificationKind, string> = {
  followerAdded: "나를 팔로우하기 시작했어요.",
  followRequestApproved: "팔로우 요청을 수락했어요.",
  followRequestReceived: "팔로우를 요청했어요.",
};

/**
 * One notification. Opening it (its profile link, or deciding a request)
 * marks it read; a received request that can still be decided shows 승인·거절.
 */
export function NotificationItem({ notification, index }: { notification: Notification; index: number }) {
  const notify = useUIStore((state) => state.notify);
  const setUtility = useUIStore((state) => state.setUtility);
  const decide = useDecideFollowRequest();
  const open = useOpenNotification();
  const { actor, followRequestId, read } = notification;

  function markRead() {
    if (!read) open.mutate(notification.id);
  }

  async function answer(decision: "approve" | "reject") {
    if (!followRequestId || decide.isPending) return;
    markRead();
    try {
      await decide.mutateAsync({ requestId: followRequestId, decision, profileId: actor?.id });
      notify(decision === "approve" ? "팔로우 요청을 승인했어요." : "팔로우 요청을 거절했어요.");
    } catch (error) {
      notify((error as Error).message, true);
    }
  }

  return (
    <div className={`notification-item ${read ? "" : styles.unread}`}>
      <Avatar name={actor ? actor.nickname ?? actor.username : "?"} photo={actor?.photo} index={index} />
      <div className={styles.notice}>
        {actor ? (
          <Link
            className={styles.open}
            href={routes.profile(actor.id)}
            onClick={() => {
              markRead();
              setUtility(null);
            }}
          >
            <strong>{actor.username}</strong>님이 {MESSAGES[notification.kind]}
            {!read && <span className="visually-hidden"> (읽지 않음)</span>}
            <small>{formatMonthDay(notification.createdAt)}</small>
          </Link>
        ) : (
          // The member can't be shown any more (left or hidden).
          <button type="button" className={styles.open} onClick={markRead}>
            <strong>알 수 없는 회원</strong>이 {MESSAGES[notification.kind]}
            {!read && <span className="visually-hidden"> (읽지 않음)</span>}
            <small>{formatMonthDay(notification.createdAt)}</small>
          </button>
        )}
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
      {!read && <span className={styles.dot} aria-hidden="true" />}
    </div>
  );
}

/** The bell's unread count; nothing when all are read. */
export function UnreadBadge({ count }: { count: number }) {
  if (!count) return null;
  return (
    <span className={styles.badge} aria-hidden="true">
      {count > 9 ? "9+" : count}
    </span>
  );
}
