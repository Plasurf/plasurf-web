import { DataError } from "../../data/errors";
import type { MyProfile, Notification, ProfilePatch, ProfileView, ReportTarget } from "../../data/types";
import type { MockEngine } from "../../mock/engine";
import type { ApiSchemas } from "../client";
import { apiPlaceSummary, apiProfileRef } from "./convert";
import { invalid, limit, oneOf, pageOf, requireMember, text } from "./params";
import { route, withStatus } from "./router";

// Profiles (member/profiles.yaml), relationships and notifications
// (member/social.yaml), reports (member/reports.yaml).

function profileVersion(engine: MockEngine, profileId: string) {
  try {
    return engine.reportSnapshot({ kind: "profile", profileId }).version;
  } catch {
    return null;
  }
}

function apiProfileView(engine: MockEngine, profile: ProfileView): ApiSchemas["ProfileView"] {
  return {
    ...apiProfileRef(profile),
    bio: profile.bio,
    ...engine.profileAccess(profile.id),
    followerCount: profile.followerCount,
    followingCount: profile.followingCount,
    version: profileVersion(engine, profile.id),
  };
}

function apiMyProfile(engine: MockEngine, profile: MyProfile): ApiSchemas["MyProfile"] {
  return {
    ...apiProfileRef(profile),
    bio: profile.bio,
    visibility: profile.visibility,
    canViewSavedPlaces: true,
    canViewConnections: true,
    followerCount: profile.followerCount,
    followingCount: profile.followingCount,
    version: profileVersion(engine, profile.id),
    isDefault: engine.myProfiles().find(({ id }) => id === profile.id)?.isDefault ?? false,
    restricted: profile.restricted,
  };
}

function apiNotification(notification: Notification): ApiSchemas["Notification"] {
  return {
    id: notification.id,
    kind: notification.kind,
    createdAt: notification.createdAt,
    // The mock keeps whether it was read, not when.
    readAt: notification.read ? notification.createdAt : null,
    actor: notification.actor && apiProfileRef(notification.actor),
    followRequestId: notification.followRequestId,
  };
}

// ---- Profiles ----

route("get", "/me/profiles", ({ engine }) => {
  requireMember(engine);
  return { items: engine.myProfiles().map((profile) => ({ ...apiProfileRef(profile), isDefault: profile.isDefault })) };
});

route("post", "/me/profiles", ({ engine, body }) => {
  requireMember(engine);
  if (typeof body?.username !== "string") throw invalid();
  return apiMyProfile(engine, engine.createProfile(body));
}, { status: 201 });

route("put", "/me/default-profile", ({ engine, body }) => {
  requireMember(engine);
  if (typeof body?.profileId !== "string") throw invalid();
  engine.setDefaultProfile(body.profileId);
});

route("post", "/me/profiles/{profileId}/deletion/email-challenges", ({ engine, params }) => {
  requireMember(engine);
  return engine.sendProfileDeletionCode(params.profileId);
}, { status: 201 });

route("post", "/me/profiles/{profileId}/deletion", ({ engine, params, body }) => {
  requireMember(engine);
  if (typeof body?.challengeId !== "string" || typeof body.code !== "string") throw invalid();
  engine.deleteProfile(params.profileId, body);
});

route("get", "/me/profile", ({ engine }) => {
  requireMember(engine);
  return apiMyProfile(engine, engine.myProfile());
});

route("patch", "/me/profile", ({ engine, body }) => {
  requireMember(engine);
  if (!body || typeof body !== "object") throw invalid();
  const patch: ProfilePatch = {};
  if ("username" in body) patch.username = body.username;
  if ("nickname" in body) patch.nickname = body.nickname;
  if ("bio" in body) patch.bio = body.bio;
  if ("photoId" in body) patch.photoId = body.photoId;
  if ("visibility" in body) patch.visibility = body.visibility;
  return apiMyProfile(engine, engine.updateMyProfile(patch));
});

route("get", "/profiles/{profileId}", ({ engine, params }) => {
  requireMember(engine);
  return apiProfileView(engine, engine.profileView(params.profileId).profile);
});

route("get", "/profiles", ({ engine, query }) => {
  requireMember(engine);
  const page = engine.searchProfiles(text(query, "q") ?? "", text(query, "cursor"));
  return { items: page.items.map(apiProfileRef), nextCursor: page.nextCursor };
});

route("get", "/discovery/profiles", ({ engine, query }) => {
  requireMember(engine);
  const page = pageOf(engine.suggestedProfiles(), query);
  return {
    items: page.items.map(({ profile, reason }) => ({
      profile: apiProfileView(engine, { ...profile, followerCount: profile.followerCount, followingCount: profile.followingCount }),
      ...(reason ? { reason } : {}),
    })),
    nextCursor: page.nextCursor,
  };
});

route("get", "/profiles/{profileId}/connections", ({ engine, params, query }) => {
  requireMember(engine);
  const direction = oneOf(query, "direction", ["followers", "following"] as const, { required: true })!;
  const page = engine.profileConnections(params.profileId, direction, text(query, "cursor"), limit(query));
  return { items: page.items.map(apiProfileRef), nextCursor: page.nextCursor };
});

route("get", "/profiles/{profileId}/saved-places", ({ engine, params, query }) => {
  requireMember(engine);
  const term = text(query, "q")?.trim();
  const saved = engine.profileSavedPlaces(params.profileId).filter((place) => !term || place.name.includes(term));
  const page = pageOf(saved, query);
  return {
    items: page.items.map((place) => ({ place: apiPlaceSummary(engine.placeCard(place.id)), effectiveIconCode: place.effectiveIconCode })),
    nextCursor: page.nextCursor,
  };
});

// ---- Relationships ----

route("get", "/profiles/{profileId}/relationship", ({ engine, params }) => {
  requireMember(engine);
  return engine.relationship(params.profileId);
});

route("put", "/me/follows/{profileId}", ({ engine, params }) => {
  requireMember(engine);
  const follow = engine.follow(params.profileId);
  if (follow === "none") throw new DataError("FOLLOW_UNAVAILABLE", "팔로우할 수 없어요.", "conflict");
  return { follow, requestId: engine.relationship(params.profileId).requestId };
});

route("delete", "/me/follows/{profileId}", ({ engine, params }) => {
  requireMember(engine);
  engine.unfollow(params.profileId);
});

route("get", "/me/follow-requests", ({ engine, query }) => {
  requireMember(engine);
  const direction = oneOf(query, "direction", ["received", "sent"] as const, { required: true })!;
  const page = pageOf(engine.followRequests(direction), query);
  return {
    items: page.items.map((request) => ({ ...request, from: apiProfileRef(request.from), to: apiProfileRef(request.to) })),
    nextCursor: page.nextCursor,
  };
});

route("post", "/me/follow-requests/{requestId}/decisions", ({ engine, params, body }) => {
  requireMember(engine);
  const decision = body?.decision;
  if (!decision || !["approve", "reject", "cancel"].includes(decision)) throw invalid();
  const request = engine.decideFollowRequest(params.requestId, decision);
  return { ...request, from: apiProfileRef(request.from), to: apiProfileRef(request.to) };
});

route("get", "/me/close-friends", ({ engine, query }) => {
  requireMember(engine);
  const page = pageOf(engine.closeFriends(), query);
  return { items: page.items.map(apiProfileRef), nextCursor: page.nextCursor };
});

route("put", "/me/close-friends/{profileId}", ({ engine, params }) => {
  requireMember(engine);
  engine.setCloseFriend(params.profileId, true);
});

route("delete", "/me/close-friends/{profileId}", ({ engine, params }) => {
  requireMember(engine);
  engine.setCloseFriend(params.profileId, false);
});

route("get", "/me/blocks", ({ engine, query }) => {
  requireMember(engine);
  const page = pageOf(engine.blockedProfiles(), query);
  return { items: page.items.map(apiProfileRef), nextCursor: page.nextCursor };
});

route("put", "/me/blocks/{profileId}", ({ engine, params }) => {
  requireMember(engine);
  engine.setBlocked(params.profileId, true);
});

route("delete", "/me/blocks/{profileId}", ({ engine, params }) => {
  requireMember(engine);
  engine.setBlocked(params.profileId, false);
});

// ---- Notifications ----

route("get", "/me/notifications", ({ engine, query }) => {
  requireMember(engine);
  const list = engine.notifications();
  const page = pageOf(list.items, query);
  return { items: page.items.map(apiNotification), nextCursor: page.nextCursor, unreadCount: list.unreadCount };
});

route("put", "/me/notifications/{notificationId}/read", ({ engine, params }) => {
  requireMember(engine);
  return apiNotification(engine.openNotification(params.notificationId));
});

// ---- Reports ----

const TARGET: Record<ApiSchemas["ReportCreate"]["targetType"], (id: string) => ReportTarget> = {
  profile: (profileId) => ({ kind: "profile", profileId }),
  post: (postId) => ({ kind: "post", postId }),
  review: (reviewId) => ({ kind: "review", reviewId }),
};

// A new report is 201; the same profile reporting the same version again gets 200 with the existing one.
route("post", "/reports", ({ engine, body }) => {
  requireMember(engine);
  if (!body || typeof body !== "object" || !(body.targetType in TARGET) || !body.targetId || !body.version) throw invalid();
  const receipt = engine.report({
    target: TARGET[body.targetType](body.targetId),
    version: body.version,
    reason: body.reason,
    note: body.description,
  });
  return receipt.alreadyReported
    ? withStatus(200, { ...receipt, alreadyReported: true as const })
    : { ...receipt, alreadyReported: false as const };
}, { status: 201 });
