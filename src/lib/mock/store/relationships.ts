import { DataError } from "../../data/errors";
import type { FollowRequest, FollowState, ProfileRef, Relationship } from "../../data/types";
import type { Account } from "./database";
import { NotificationsStore } from "./notifications";

/** Relationships (lib/data/relationships.ts). */
export abstract class RelationshipsStore extends NotificationsStore {
  relationship(id: string): Relationship {
    const account = this.account();
    this.otherProfile(account, id);
    const blocked = this.blocked(account, id);
    const following = !blocked && account.followingIds.includes(id);
    const request = blocked ? undefined : this.pendingRequest(account.profile.id, id);
    return {
      follow: following ? "following" : request ? "requested" : "none",
      requestId: request?.id ?? null,
      closeFriend: following && account.closeFriendIds.includes(id),
      blocked,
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
    const previous = { following: account.followingIds, closeFriends: account.closeFriendIds };
    account.followingIds = [...new Set(following)];
    account.closeFriendIds = closeFriends;
    account.profile.followingCount = account.followingIds.length;
    try {
      this.persist();
    } catch (error) {
      account.followingIds = previous.following;
      account.closeFriendIds = previous.closeFriends;
      account.profile.followingCount = previous.following.length;
      throw error;
    }
  }

  followRequests(direction: "received" | "sent"): FollowRequest[] {
    const account = this.account();
    return this.db.followRequests
      .filter((request) => request.state === "pending" && (direction === "received"
        // Received requests only wait while the profile is private.
        ? request.recipientId === account.profile.id && account.profile.visibility === "private"
        : request.senderId === account.profile.id))
      .filter((request) => !this.blocked(account, direction === "received" ? request.senderId : request.recipientId))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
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
    if (request.state !== "pending")
      throw new DataError("FOLLOW_REQUEST_ALREADY_HANDLED", "이미 처리된 팔로우 요청이에요.", "conflict");
    request.state = decision === "approve" ? "approved" : decision === "reject" ? "rejected" : "cancelled";
    if (received) request.decidedByRecipient = true;
    this.persist();
    return this.followRequest(request);
  }

  closeFriends(): ProfileRef[] {
    const account = this.account();
    return account.closeFriendIds
      .filter((id) => account.followingIds.includes(id))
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
    return this.account().blockedIds.flatMap((id) => this.summaryOf(id) ?? []);
  }

  setBlocked(id: string, blocked: boolean) {
    const account = this.account();
    this.otherProfile(account, id);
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
      if (request.senderId === account.profile.id && request.recipientId === id) request.state = "cancelled";
      if (request.senderId === id && request.recipientId === account.profile.id) request.state = "rejected";
    }
    this.persist();
  }

}
