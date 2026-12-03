import test from "node:test";
import assert from "node:assert/strict";
import { MockEngine } from "../src/lib/mock/engine";
import { ApiError, type Profile, type Schema } from "../src/lib/api/types";

function setup() {
  const data = new Map<string, string>();
  const storage = {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  };
  return new MockEngine(storage);
}

async function rejects(promise: Promise<unknown>, code: string) {
  await assert.rejects(promise, (error) => error instanceof ApiError && error.code === code);
}

const requests = (engine: MockEngine, direction: "received" | "sent") =>
  engine.request<Schema["FollowRequestPage"]>("GET", `/api/v1/me/follow-requests?direction=${direction}`);
const notifications = (engine: MockEngine) =>
  engine.request<Schema["NotificationPage"]>("GET", "/api/v1/me/notifications");
const person = (engine: MockEngine, id: string) =>
  engine.request<Schema["OtherProfile"]>("GET", `/api/v1/profiles/${id}`);

test("following a private profile sends one pending request that the sender can cancel", async () => {
  const engine = setup();
  const first = await engine.request<Schema["FollowResult"]>("POST", "/api/v1/profiles/suggested-taeo/follow");
  const again = await engine.request<Schema["FollowResult"]>("POST", "/api/v1/profiles/suggested-taeo/follow");
  assert.equal(first.status, "requested");
  assert.deepEqual(again, first);
  assert.equal((await person(engine, "suggested-taeo")).viewer?.outgoingRequestId, "requestId" in first ? first.requestId : "");
  await rejects(engine.request("GET", "/api/v1/profiles/suggested-taeo/saved-places"), "FORBIDDEN");

  const [sent] = (await requests(engine, "sent")).items;
  const cancelled = await engine.request<Schema["FollowRequest"]>("PATCH", `/api/v1/me/follow-requests/${sent.id}`, { decision: "cancel" });
  assert.equal(cancelled.state, "cancelled");
  await rejects(engine.request("PATCH", `/api/v1/me/follow-requests/${sent.id}`, { decision: "cancel" }), "FOLLOW_REQUEST_ALREADY_HANDLED");
  assert.equal((await person(engine, "suggested-taeo")).viewer?.outgoingRequestId, null);
});

test("received requests wait while private, can be decided once, and turning public approves the rest", async () => {
  const engine = setup();
  assert.equal((await requests(engine, "received")).items.length, 0, "a public profile has no waiting requests");
  await engine.request("PATCH", "/api/v1/me/profile", { visibility: "private" });
  const waiting = (await requests(engine, "received")).items;
  assert.equal(waiting.length, 2);
  const actionable = (await notifications(engine)).items.filter((item) => item.followRequestId);
  assert.equal(actionable.length, 2);

  const before = (await engine.request<Profile>("GET", "/api/v1/me/profile")).followerCount;
  await engine.request("PATCH", `/api/v1/me/follow-requests/${waiting[0].id}`, { decision: "approve" });
  await rejects(engine.request("PATCH", `/api/v1/me/follow-requests/${waiting[0].id}`, { decision: "reject" }), "FOLLOW_REQUEST_ALREADY_HANDLED");
  await rejects(engine.request("PATCH", `/api/v1/me/follow-requests/${waiting[1].id}`, { decision: "cancel" }), "FORBIDDEN");
  const handled = (await notifications(engine)).items.find((item) => item.actor?.id === waiting[0].sender.id);
  assert.equal(handled?.followRequestId, null, "a decided request keeps its notice without an action");

  await engine.request("PATCH", "/api/v1/me/profile", { visibility: "public" });
  assert.equal((await engine.request<Profile>("GET", "/api/v1/me/profile")).followerCount, before + 2);
  const notices = (await notifications(engine)).items.map((item) => item.actor?.id);
  assert.ok(!notices.includes(waiting[1].sender.id), "auto-approval adds no notice for the recipient");
});

test("close friends must be followed and unfollowing removes the designation for good", async () => {
  const engine = setup();
  const list = async () => (await engine.request<Schema["ProfilePage"]>("GET", "/api/v1/me/close-friends")).items.map(({ id }) => id);
  await rejects(engine.request("PUT", "/api/v1/me/close-friends/suggested-hana"), "FOLLOW_REQUIRED");
  await engine.request("PUT", "/api/v1/me/close-friends/friend-1");
  assert.deepEqual(await list(), ["friend-1"]);
  await engine.request("DELETE", "/api/v1/me/following/friend-1");
  await engine.request("POST", "/api/v1/profiles/friend-1/follow");
  assert.deepEqual(await list(), [], "refollowing does not restore it");
});

test("blocking ends relationships, hides records and search, and unblocking restores nothing", async () => {
  const engine = setup();
  await engine.request("PUT", "/api/v1/me/close-friends/friend-1");
  await engine.request("PUT", "/api/v1/me/blocks/friend-1");
  assert.equal((await person(engine, "friend-1")).viewer, null);
  await rejects(engine.request("GET", "/api/v1/profiles/friend-1/saved-places"), "FORBIDDEN");
  await rejects(engine.request("POST", "/api/v1/profiles/friend-1/follow"), "FOLLOW_UNAVAILABLE");
  const blocked = await engine.request<Schema["ProfilePage"]>("GET", "/api/v1/me/blocks");
  assert.deepEqual(blocked.items.map(({ id }) => id), ["friend-1"]);
  const username = blocked.items[0].username;
  const search = await engine.request<Schema["ProfilePage"]>("GET", `/api/v1/profiles?query=${username}`);
  assert.ok(!search.items.some(({ id }) => id === "friend-1"));
  const feed = await engine.request<Schema["FeedPage"]>("GET", "/api/v1/feed");
  assert.ok(!feed.items.some(({ record }) => record.author.id === "friend-1"));

  await engine.request("DELETE", "/api/v1/me/blocks/friend-1");
  const after = await person(engine, "friend-1");
  assert.equal(after.viewer?.following, false, "the follow is not restored");
  assert.deepEqual((await engine.request<Schema["ProfilePage"]>("GET", "/api/v1/me/close-friends")).items, []);
});

test("a report is accepted once per target and checks the target", async () => {
  const engine = setup();
  const feed = await engine.request<Schema["FeedPage"]>("GET", "/api/v1/feed");
  const target = { kind: "representativeRecord", recordId: feed.items[0].record.id } as const;
  const receipt = await engine.request<Schema["ReportReceipt"]>("POST", "/api/v1/reports", { target, reason: "spam" });
  assert.ok(receipt.id);
  await rejects(engine.request("POST", "/api/v1/reports", { target, reason: "spam" }), "REPORT_ALREADY_PENDING");
  await rejects(engine.request("POST", "/api/v1/reports", { target: { kind: "profile", profileId: "friend-1" }, reason: "nope" }), "VALIDATION_FAILED");
  await rejects(engine.request("POST", "/api/v1/reports", {
    target: { kind: "profile", profileId: "friend-1" }, reason: "other", description: "가".repeat(1001),
  }), "VALIDATION_FAILED");
  await rejects(engine.request("POST", "/api/v1/reports", { target: { kind: "profile", profileId: "profile-demo" }, reason: "spam" }), "VALIDATION_FAILED");
  await engine.request("POST", "/api/v1/reports", { target: { kind: "profile", profileId: "friend-1" }, reason: "impersonation" });
});
