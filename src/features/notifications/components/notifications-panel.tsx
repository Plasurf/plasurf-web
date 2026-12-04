"use client";
import { Loading, Modal } from "@/shared/ui/components";
import { useNotifications } from "../queries";
import { NotificationItem } from "./notification-item";

/** The notifications side panel. Opening it reads nothing (policy). */
export function NotificationsPanel({ onClose }: { onClose: () => void }) {
  const notices = useNotifications();
  const notifications = notices.data?.items ?? [];
  return (
    <Modal title="알림" side onClose={onClose}>
      {notices.error ? (
        <p className="field-error" role="alert">
          {notices.error.message}
        </p>
      ) : notices.isPending ? (
        <Loading text="알림을 불러오는 중" />
      ) : !notifications.length ? (
        <p className="muted">아직 새로운 알림이 없어요.</p>
      ) : (
        <>
          <h3 className="ig-notification-title">최근 알림</h3>
          {notifications.map((n, i) => (
            <NotificationItem key={n.id} notification={n} index={i} />
          ))}
        </>
      )}
    </Modal>
  );
}
