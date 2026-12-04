import { demoProfile, friends, profileSummary } from "../data";
import { DataError } from "../../data/errors";
import type { Notification, NotificationList } from "../../data/types";
import type { Account } from "./database";
import { PlacesStore } from "./places";

/** Notifications (lib/data/notifications.ts). */
export abstract class NotificationsStore extends PlacesStore {
  protected notificationItems(account: Account): Omit<Notification, "read">[] {
    // Received requests: actionable while pending (the profile is private),
    // kept without an action once the recipient decided them.
    const requests = this.db.followRequests
      .filter((request) => request.recipientId === account.profile.id && (
        request.decidedByRecipient ||
        (request.state === "pending" && account.profile.visibility === "private")))
      .flatMap((request): Omit<Notification, "read">[] => {
        const actor = this.summaryOf(request.senderId);
        return actor ? [{
          id: `notification-${request.id}`,
          kind: "followRequestReceived",
          createdAt: request.createdAt,
          actor,
          followRequestId: request.state === "pending" ? request.id : null,
        }] : [];
      });
    const samples: Omit<Notification, "read">[] = account.profile.id !== demoProfile.id ? [] : [
      { id: "n1", kind: "followerAdded", createdAt: "2026-11-30T04:00:00Z", actor: profileSummary(friends[0]), followRequestId: null },
      { id: "n2", kind: "followRequestApproved", createdAt: "2026-11-29T08:00:00Z", actor: profileSummary(friends[1]), followRequestId: null },
    ];
    // Follows and approvals other members made (Mock panel scenarios).
    const events = (this.db.events ?? [])
      .filter((event) => event.recipientId === account.profile.id)
      .flatMap((event): Omit<Notification, "read">[] => {
        const actor = this.summaryOf(event.actorId);
        return actor ? [{ id: event.id, kind: event.kind, createdAt: event.createdAt, actor, followRequestId: null }] : [];
      });
    return [...requests, ...events, ...samples]
      .filter((item) => !item.actor || !this.blocked(account, item.actor.id))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id));
  }

  notifications(): NotificationList {
    const account = this.account();
    const read = new Set(account.readNotificationIds ?? []);
    const items = this.notificationItems(account).map((item) => ({ ...item, read: read.has(item.id) }));
    return { items, unreadCount: items.filter((item) => !item.read).length };
  }

  openNotification(id: string): Notification {
    const account = this.account();
    const item = this.notificationItems(account).find((candidate) => candidate.id === id);
    if (!item) throw new DataError("NOTIFICATION_NOT_FOUND", "알림을 찾을 수 없어요.", "notFound");
    account.readNotificationIds ??= [];
    if (!account.readNotificationIds.includes(id)) {
      account.readNotificationIds.push(id);
      this.persist();
    }
    return { ...item, read: true };
  }
}
