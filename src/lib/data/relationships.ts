import { mockClient } from "./mock";
import type { FollowRequest, FollowState, ProfileRef, ProfileSuggestion, Relationship } from "./types";

/**
 * Follow, follow requests, close friends and blocks (product policy:
 * 팔로우와 차단 및 알림). Every call acts as the current profile.
 */
export type RelationshipsClient = {
  /** The current profile's relationship to another profile. */
  get(profileId: string): Promise<Relationship>;
  /** Public profiles are followed at once; private ones receive a request. */
  follow(profileId: string): Promise<FollowState>;
  /** Ends my follow; also ends the close friend designation. */
  unfollow(profileId: string): Promise<void>;
  /** Requests waiting for me (while my profile is private) or sent by me. */
  requests(direction: "received" | "sent"): Promise<FollowRequest[]>;
  /** The recipient approves or rejects, the sender cancels; once only. */
  decideRequest(requestId: string, decision: "approve" | "reject" | "cancel"): Promise<FollowRequest>;
  closeFriends(): Promise<ProfileRef[]>;
  /** Only profiles I follow can be close friends. */
  setCloseFriend(profileId: string, closeFriend: boolean): Promise<void>;
  blocked(): Promise<ProfileRef[]>;
  /** Blocking ends follows both ways, close friends and pending requests. */
  block(profileId: string): Promise<void>;
  /** Restores none of the earlier relationships. */
  unblock(profileId: string): Promise<void>;
  /** Profiles to suggest following (members only). */
  suggestions(): Promise<ProfileSuggestion[]>;
};

export const relationships = mockClient<RelationshipsClient>("relationships", {
  get: (store, id) => store.relationship(id),
  follow: (store, id) => store.follow(id),
  unfollow: (store, id) => store.unfollow(id),
  requests: (store, direction) => store.followRequests(direction),
  decideRequest: (store, id, decision) => store.decideFollowRequest(id, decision),
  closeFriends: (store) => store.closeFriends(),
  setCloseFriend: (store, id, on) => store.setCloseFriend(id, on),
  blocked: (store) => store.blockedProfiles(),
  block: (store, id) => store.setBlocked(id, true),
  unblock: (store, id) => store.setBlocked(id, false),
  suggestions: (store) => store.suggestedProfiles(),
});
