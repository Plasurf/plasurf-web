import { DataError } from "../../data/errors";
import type { FollowRequest, FollowState, ProfileRef, Relationship } from "../../data/types";
import type { Account } from "./database";
import { NotificationsStore } from "./notifications";

/** Relationships (lib/data/relationships.ts). */
export abstract class RelationshipsStore extends NotificationsStore {
  relationship(id: string): Relationship {
    const account = this.account();
    this.otherProfile(account, id);
    const eitherWay = this.blocked(account, id);
    const following = !eitherWay && account.followingIds.includes(id);
    const request = eitherWay ? undefined : this.pendingRequest(account.profile.id, id);
    return {
      follow: following ? "following" : request ? "requested" : "none",
      requestId: request?.id ?? null,
      closeFriend: following && account.closeFriendIds.includes(id),
      // Only my own block: being blocked is not shown.
      blocked: account.blockedIds.includes(id),
    };
  }

  follow(id: string): FollowState {
    const account = this.account();
    this.otherProfile(account, id);
    if (this.blocked(account, id))
      throw new DataError("FOLLOW_UNAVAILABLE", "차단한 프로필은 팔로우할 수 없어요.", "conflict");
    if (account.followingIds.includes(id)) return "following";
    if (this.isPrivate(id)) {
      if (!this.pendingRequest(account.profile.id, id)) {
        this.db.followRequests.push({
          id: `request-${crypto.randomUUID()}`,
          senderId: account.profile.id,
          recipientId: id,
          state: "pending",
          createdAt: new Date(this.now()).toISOString(),
        });
        this.persist();
      }
      return "requested";
    }
    this.updateFollowing(account, [...account.followingIds, id], account.closeFriendIds);
    (this.db.events ??= []).push({
      id: `event-${crypto.randomUUID()}`, kind: "followerAdded", actorId: account.profile.id,
      recipientId: id, createdAt: new Date(this.now()).toISOString(),
    });
    this.persist();
    return "following";
  }

  unfollow(id: string) {
    const account = this.account();
    this.otherProfile(account, id);
    // Unfollowing also ends the close friend designation (not restored on refollow).
    this.updateFollowing(account, account.followingIds.filter((item) => item !== id),
      account.closeFriendIds.filter((item) => item !== id));
  }

  protected updateFollowing(account: Account, following: string[], closeFriends: string[]) {
    account.followingIds = [...new Set(following)];
    account.closeFriendIds = closeFriends;
    account.profile.followingCount = account.followingIds.length;
    this.persist();
  }

  followRequests(direction: "received" | "sent"): FollowRequest[] {
    const account = this.account();
    return this.db.followRequests
      .filter((request) => request.state === "pending" && (direction === "received"
        // Received requests only wait while the profile is private.
        ? request.recipientId === account.profile.id && account.profile.visibility === "private"
        : request.senderId === account.profile.id))
      .filter((request) => {
        const other = direction === "received" ? request.senderId : request.recipientId;
        return !this.blocked(account, other) && !this.hidden(other);
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id))
      .map((request) => this.followRequest(request));
  }

  decideFollowRequest(id: string, decision: "approve" | "reject" | "cancel"): FollowRequest {
    const account = this.account();
    const request = this.db.followRequests.find((item) => item.id === id);
    const received = request?.recipientId === account.profile.id;
    const sent = request?.senderId === account.profile.id;
    if (!request || (!received && !sent))
      throw new DataError("NOT_FOUND", "팔로우 요청을 찾을 수 없어요.", "notFound");
    if (received ? decision === "cancel" : decision !== "cancel")
      throw new DataError("FOLLOW_REQUEST_NOT_YOURS", "이 요청을 처리할 수 없어요.", "forbidden");
    // The other side hidden or a block either way: as if there were no request.
    const other = received ? request.senderId : request.recipientId;
    if (this.hidden(other) || this.blocked(account, other))
      throw new DataError("NOT_FOUND", "팔로우 요청을 찾을 수 없어요.", "notFound");
    const target = decision === "approve" ? "approved" : decision === "reject" ? "rejected" : "cancelled";
    if (request.state !== "pending") {
      // The same decision again answers the current state; another one lost the race.
      if (request.state === target) return this.followRequest(request);
      throw new DataError("FOLLOW_REQUEST_RESOLVED", "이미 처리된 팔로우 요청이에요.", "conflict");
    }
    if (target === "approved") this.approveFollowRequest(request);
    else request.state = target;
    if (received) request.decidedByRecipient = true;
    this.persist();
    return this.followRequest(request);
  }

  closeFriends(): ProfileRef[] {
    const account = this.account();
    // Newest designation first (ids are kept in designation order).
    return [...account.closeFriendIds].reverse()
      .filter((id) => account.followingIds.includes(id) && !this.hidden(id) && !this.blocked(account, id))
      .flatMap((id) => this.summaryOf(id) ?? []);
  }

  setCloseFriend(id: string, closeFriend: boolean) {
    const account = this.account();
    this.otherProfile(account, id);
    if (closeFriend && !account.followingIds.includes(id))
      throw new DataError("FOLLOW_REQUIRED", "내가 팔로우한 프로필만 친한 친구로 지정할 수 있어요.", "conflict");
    account.closeFriendIds = closeFriend
      ? [...new Set([...account.closeFriendIds, id])]
      : account.closeFriendIds.filter((item) => item !== id);
    this.persist();
  }

  blockedProfiles(): ProfileRef[] {
    // Newest block first (ids are kept in block order).
    return [...this.account().blockedIds].reverse().flatMap((id) => this.summaryOf(id) ?? []);
  }

  setBlocked(id: string, blocked: boolean) {
    const account = this.account();
    // Unblocking takes anyone in the block list, hidden or not.
    this.otherProfile(account, id, { hiddenToo: !blocked });
    if (!blocked) {
      account.blockedIds = account.blockedIds.filter((item) => item !== id);
      this.persist();
      return;
    }
    // Blocking ends follows both ways, close friends and pending requests.
    account.blockedIds = [...new Set([...account.blockedIds, id])];
    account.followingIds = account.followingIds.filter((item) => item !== id);
    account.closeFriendIds = account.closeFriendIds.filter((item) => item !== id);
    account.removedFollowerIds = [...new Set([...account.removedFollowerIds, id])];
    account.profile.followingCount = account.followingIds.length;
    for (const request of this.db.followRequests) {
      if (request.state !== "pending") continue;
      // Both ways end as cancelled; a received one keeps its notification, without an action.
      if (request.senderId === account.profile.id && request.recipientId === id) request.state = "cancelled";
      if (request.senderId === id && request.recipientId === account.profile.id) {
        request.state = "cancelled";
        request.endedByBlock = true;
      }
    }
    this.persist();
  }

}
