import { demoProfile, friends } from "../data";
import { DataError } from "../../data/errors";
import type { Notification, NotificationList } from "../../data/types";
import type { Account } from "./database";
import { PlacesStore } from "./places";
import { seedTime } from "../seed-time";

/** Notifications (lib/data/notifications.ts). */
export abstract class NotificationsStore extends PlacesStore {
  protected notificationItems(account: Account): Omit<Notification, "read">[] {
    // Received requests: actionable while pending (the profile is private),
    // kept without an action once the recipient decided them.
    const requests = this.db.followRequests
      .filter((request) => request.recipientId === account.profile.id && (
        request.decidedByRecipient || request.endedByBlock ||
        (request.state === "pending" && account.profile.visibility === "private")))
      .flatMap((request): Omit<Notification, "read">[] => {
        if (!this.profileInfo(request.senderId)) return [];
        const actor = this.actorFor(account, request.senderId);
        return [{
          id: `notification-${request.id}`,
          kind: "followRequestReceived",
          createdAt: request.createdAt,
          actor,
          // Only a waiting request I can decide, about someone I can see.
          followRequestId: request.state === "pending" && actor ? request.id : null,
        }];
      });
    const samples: Omit<Notification, "read">[] = account.profile.id !== demoProfile.id ? [] : [
      { id: "n1", kind: "followerAdded", createdAt: seedTime("2026-11-30T04:00:00Z"), actor: this.actorFor(account, friends[0].id), followRequestId: null },
      { id: "n2", kind: "followRequestApproved", createdAt: seedTime("2026-11-29T08:00:00Z"), actor: this.actorFor(account, friends[1].id), followRequestId: null },
    ];
    // Follows and approvals: by other members (Mock panel scenarios) and in this app.
    const events = (this.db.events ?? [])
      .filter((event) => event.recipientId === account.profile.id && this.profileInfo(event.actorId))
      .map((event): Omit<Notification, "read"> => ({
        id: event.id, kind: event.kind, createdAt: event.createdAt, actor: this.actorFor(account, event.actorId), followRequestId: null,
      }));
    // A notification stays; who it is about shows only while they can be seen.
    return [...requests, ...events, ...samples]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id));
  }

  /** The actor as the recipient may see them now: null when hidden or a block either way. */
  private actorFor(account: Account, id: string) {
    return this.hidden(id) || this.blocked(account, id) ? null : this.summaryOf(id) ?? null;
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
    if (!item) throw new DataError("NOT_FOUND", "알림을 찾을 수 없어요.", "notFound");
    account.readNotificationIds ??= [];
    if (!account.readNotificationIds.includes(id)) {
      account.readNotificationIds.push(id);
      this.persist();
    }
    return { ...item, read: true };
  }
}
