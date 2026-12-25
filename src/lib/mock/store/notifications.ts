import { demoProfile, friends } from "../data";
import { DataError } from "../../data/errors";
import type * as Api from "../../api/contract";
import type { Account } from "./database";
import { PlacesStore } from "./places";
import { seedTime } from "../seed-time";

/** A notification before the viewer's reading of it (readAt). */
type Notice = Omit<Api.Notification, "readAt">;

/** In-app notifications (API: member/social.yaml). */
export abstract class NotificationsStore extends PlacesStore {
  protected notificationItems(account: Account): Notice[] {
    // Received requests: actionable while pending (the profile is private),
    // kept without an action once the recipient decided them.
    const requests = this.db.followRequests
      .filter((request) => request.recipientId === account.profile.id && (
        request.decidedByRecipient || request.endedByBlock ||
        (request.status === "pending" && account.profile.visibility === "private")))
      .flatMap((request): Notice[] => {
        if (!this.profileInfo(request.senderId)) return [];
        const actor = this.actorFor(account, request.senderId);
        return [{
          id: `notification-${request.id}`,
          kind: "followRequestReceived",
          createdAt: request.createdAt,
          actor,
          // Only a waiting request I can decide, about someone I can see.
          followRequestId: request.status === "pending" && actor ? request.id : null,
        }];
      });
    const samples: Notice[] = account.profile.id !== demoProfile.id ? [] : [
      { id: "n1", kind: "followerAdded", createdAt: seedTime("2026-11-30T04:00:00Z"), actor: this.actorFor(account, friends[0].id), followRequestId: null },
      { id: "n2", kind: "followRequestApproved", createdAt: seedTime("2026-11-29T08:00:00Z"), actor: this.actorFor(account, friends[1].id), followRequestId: null },
    ];
    // Follows and approvals: by other members (Mock panel scenarios) and in this app.
    const events = (this.db.events ?? [])
      .filter((event) => event.recipientId === account.profile.id && this.profileInfo(event.actorId))
      .map((event): Notice => ({
        id: event.id, kind: event.kind, createdAt: event.createdAt, actor: this.actorFor(account, event.actorId), followRequestId: null,
      }));
    // A notification stays; who it is about shows only while they can be seen.
    return [...requests, ...events, ...samples]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id));
  }

  /** The actor as the recipient may see them now: null when hidden or a block either way. */
  private actorFor(account: Account, id: string) {
    return this.hidden(id) || this.blocked(account, id) ? null : this.profileRef(id) ?? null;
  }

  /** Every notification, newest first, and how many are unread (the route pages them). */
  notifications(): { items: Api.Notification[]; unreadCount: number } {
    const account = this.account();
    const read = new Set(account.readNotificationIds ?? []);
    const items = this.notificationItems(account).map((item) => readAs(item, read.has(item.id)));
    return { items, unreadCount: items.filter((item) => item.readAt === null).length };
  }

  openNotification(id: string): Api.Notification {
    const account = this.account();
    const item = this.notificationItems(account).find((candidate) => candidate.id === id);
    if (!item) throw new DataError("NOT_FOUND", "알림을 찾을 수 없어요.", "notFound");
    account.readNotificationIds ??= [];
    if (!account.readNotificationIds.includes(id)) {
      account.readNotificationIds.push(id);
      this.persist();
    }
    return readAs(item, true);
  }
}

/** The mock keeps whether a notification was read, not when: a read one answers its own time. */
function readAs(item: Notice, read: boolean): Api.Notification {
  return { ...item, readAt: read ? item.createdAt : null };
}
