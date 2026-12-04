import { api, ok } from "../api/client";
import { toNotification } from "../api/convert";
import { allPages, MAX_PAGE } from "../api/pages";
import { dataClient } from "./run";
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

export const notifications = dataClient<NotificationsClient>("notifications", {
  async list() {
    // The panel shows every notification; the unread count comes with the first page.
    let unreadCount = 0;
    const items = await allPages(async (cursor) => {
      const page = await ok(api.GET("/me/notifications", { params: { query: { cursor, limit: MAX_PAGE } } }));
      if (!cursor) unreadCount = page.unreadCount;
      return { items: await Promise.all(page.items.map(toNotification)), nextCursor: page.nextCursor };
    });
    return { items, unreadCount };
  },
  open: async (id) => toNotification(await ok(api.PUT("/me/notifications/{notificationId}/read", { params: { path: { notificationId: id } } }))),
});
