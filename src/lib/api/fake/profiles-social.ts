import { DataError } from "../../data/errors";
import type * as Api from "../contract";
import { cursor, invalid, limit, oneOf, onlyFields, pageOf, requireMember, text } from "./params";
import { route, withStatus } from "./router";

// Profiles (member/profiles.yaml), relationships and notifications
// (member/social.yaml), reports (member/reports.yaml).

// ---- Profiles ----

route("get", "/me/profiles", ({ engine }) => {
  requireMember(engine);
  return { items: engine.myProfiles() };
});

route("post", "/me/profiles", ({ engine, body }) => {
  requireMember(engine);
  if (typeof body?.username !== "string") throw invalid();
  return engine.createProfile(body);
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
  return engine.myProfile();
});

route("patch", "/me/profile", ({ engine, body }) => {
  requireMember(engine);
  // An empty body, a field the API does not define, or a null username or visibility: 400.
  onlyFields(body, ["username", "nickname", "bio", "photoId", "visibility"]);
  if (body.username === null || body.visibility === null) throw invalid();
  const patch: Api.ProfileUpdate = {};
  if ("username" in body) patch.username = body.username;
  if ("nickname" in body) patch.nickname = body.nickname;
  if ("bio" in body) patch.bio = body.bio;
  if ("photoId" in body) patch.photoId = body.photoId;
  if ("visibility" in body) patch.visibility = body.visibility;
  return engine.updateMyProfile(patch);
});

route("get", "/profiles/{profileId}", ({ engine, params }) => {
  requireMember(engine);
  return engine.profileView(params.profileId);
});

route("get", "/profiles", ({ engine, query }) => {
  requireMember(engine);
  return engine.searchProfiles(text(query, "q") ?? "", text(query, "cursor"));
});

route("get", "/discovery/profiles", ({ engine, query }) => {
  requireMember(engine);
  return pageOf(engine.suggestedProfiles(), query);
});

route("get", "/profiles/{profileId}/connections", ({ engine, params, query }) => {
  requireMember(engine);
  const size = limit(query);
  const direction = oneOf(query, "direction", ["followers", "following"] as const, { required: true })!;
  return engine.profileConnections(params.profileId, direction, cursor(query), size);
});

route("get", "/profiles/{profileId}/saved-places", ({ engine, params, query }) => {
  requireMember(engine);
  limit(query);
  const q = text(query, "q") ?? "";
  cursor(query);
  return pageOf(engine.profileSavedPlaces(params.profileId, q), query);
});

// ---- Relationships ----

route("get", "/profiles/{profileId}/relationship", ({ engine, params }) => {
  requireMember(engine);
  return engine.relationship(params.profileId);
});

route("put", "/me/follows/{profileId}", ({ engine, params }) => {
  requireMember(engine);
  const follow = engine.follow(params.profileId);
  if (follow === "none") throw new DataError("FORBIDDEN", "팔로우할 수 없어요.", "forbidden");
  return { follow, requestId: engine.relationship(params.profileId).requestId };
});

route("delete", "/me/follows/{profileId}", ({ engine, params }) => {
  requireMember(engine);
  engine.unfollow(params.profileId);
});

route("get", "/me/follow-requests", ({ engine, query }) => {
  requireMember(engine);
  const direction = oneOf(query, "direction", ["received", "sent"] as const, { required: true })!;
  return pageOf(engine.followRequests(direction), query);
});

route("post", "/me/follow-requests/{requestId}/decisions", ({ engine, params, body }) => {
  requireMember(engine);
  const decision = body?.decision;
  if (!decision || !["approve", "reject", "cancel"].includes(decision)) throw invalid();
  return engine.decideFollowRequest(params.requestId, decision);
});

route("get", "/me/close-friends", ({ engine, query }) => {
  requireMember(engine);
  return pageOf(engine.closeFriends(), query);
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
  return pageOf(engine.blockedProfiles(), query);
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
  return { ...pageOf(list.items, query), unreadCount: list.unreadCount };
});

route("put", "/me/notifications/{notificationId}/read", ({ engine, params }) => {
  requireMember(engine);
  return engine.openNotification(params.notificationId);
});

// ---- Reports ----

const TARGET_TYPES: Api.ReportCreate["targetType"][] = ["profile", "post", "review"];

// A new report is 201; the same profile reporting the same version again gets 200 with the existing one.
route("post", "/reports", ({ engine, body }) => {
  requireMember(engine);
  if (!body || typeof body !== "object" || !TARGET_TYPES.includes(body.targetType) || !body.targetId || !body.version) throw invalid();
  const receipt = engine.report({
    targetType: body.targetType,
    targetId: body.targetId,
    version: body.version,
    reason: body.reason,
    description: body.description,
  });
  return receipt.alreadyReported
    ? withStatus(200, { ...receipt, alreadyReported: true as const })
    : { ...receipt, alreadyReported: false as const };
}, { status: 201 });
