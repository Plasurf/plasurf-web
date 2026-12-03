import { mockClient } from "./mock";
import type { Notification, NotificationList } from "./types";

/**
 * In-app notifications (product policy: 앱 내 알림): a follow request
 * received, my request approved, a new follower of my public profile.
 */
export type NotificationsClient = {
  /** Newest first. Listing never changes what has been read. */
  list(): Promise<NotificationList>;
  /** Opening one notification marks it read. */
  open(id: string): Promise<Notification>;
};

export const notifications = mockClient<NotificationsClient>("notifications", {
  list: (store) => store.notifications(),
  open: (store, id) => store.openNotification(id),
});
