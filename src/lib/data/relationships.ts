import { api, ok } from "../api/client";
import type * as Api from "../api/contract";
import { toFollowRequest, toProfileRef, toProfileView } from "../api/convert";
import { allPages, MAX_PAGE } from "../api/pages";
import { dataClient } from "./run";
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

const profileRefs = (read: (cursor: string | undefined) => Promise<{ items: Api.ProfileRef[]; nextCursor: string | null }>) =>
  allPages(async (cursor) => {
    const page = await read(cursor);
    return { items: await Promise.all(page.items.map(toProfileRef)), nextCursor: page.nextCursor };
  });

export const relationships = dataClient<RelationshipsClient>("relationships", {
  get: (profileId) => ok(api.GET("/profiles/{profileId}/relationship", { params: { path: { profileId } } })),
  follow: async (profileId) => (await ok(api.PUT("/me/follows/{profileId}", { params: { path: { profileId } } }))).follow,
  async unfollow(profileId) {
    await ok(api.DELETE("/me/follows/{profileId}", { params: { path: { profileId } } }));
  },
  requests: (direction) => allPages(async (cursor) => {
    const page = await ok(api.GET("/me/follow-requests", { params: { query: { direction, cursor, limit: MAX_PAGE } } }));
    return { items: await Promise.all(page.items.map(toFollowRequest)), nextCursor: page.nextCursor };
  }),
  decideRequest: async (requestId, decision) => toFollowRequest(await ok(api.POST("/me/follow-requests/{requestId}/decisions", {
    params: { path: { requestId } },
    body: { decision },
  }))),
  closeFriends: () => profileRefs((cursor) => ok(api.GET("/me/close-friends", { params: { query: { cursor, limit: MAX_PAGE } } }))),
  async setCloseFriend(profileId, closeFriend) {
    const options = { params: { path: { profileId } } };
    await ok(closeFriend ? api.PUT("/me/close-friends/{profileId}", options) : api.DELETE("/me/close-friends/{profileId}", options));
  },
  blocked: () => profileRefs((cursor) => ok(api.GET("/me/blocks", { params: { query: { cursor, limit: MAX_PAGE } } }))),
  async block(profileId) {
    await ok(api.PUT("/me/blocks/{profileId}", { params: { path: { profileId } } }));
  },
  async unblock(profileId) {
    await ok(api.DELETE("/me/blocks/{profileId}", { params: { path: { profileId } } }));
  },
  async suggestions() {
    const page = await ok(api.GET("/discovery/profiles"));
    return Promise.all(page.items.map(async ({ profile, reason }) => ({ profile: await toProfileView(profile), ...(reason ? { reason } : {}) })));
  },
});

