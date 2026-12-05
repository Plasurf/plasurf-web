import test from "node:test";
import { feed } from "../src/lib/data/feed";
import { places } from "../src/lib/data/places";
import { profiles } from "../src/lib/data/profiles";
import { records } from "../src/lib/data/records";
import { relationships } from "../src/lib/data/relationships";
import { setMockEngine } from "../src/lib/mock/instance";
import { forgetAccess } from "../src/lib/api/session";
import assert from "node:assert/strict";
import { QueryObserver } from "@tanstack/react-query";
import { MockEngine } from "../src/lib/mock/engine";
import { accounts } from "../src/lib/data/accounts";
import { media } from "../src/lib/data/media";
import { createQueryClient } from "../src/shared/query/client";
import { AFFECTED_BY, keys, refreshScopes } from "../src/shared/query/keys";
import { updateRecordCache } from "../src/features/places/cache";
import { refreshRelationships } from "../src/features/relationships/queries";
import { synchronizeSession } from "../src/features/auth/session";
import { createUIStore } from "../src/shared/ui/store";
import type { PlaceDetail, Session } from "../src/lib/data/types";

/** The demo account acting as its own profile: the screens' cache scope. */
const DEMO_SCOPE = "demo/profile-demo";

// Data clients (lib/data) call this store directly, as in the browser.
function transport() {
  const data = new Map<string, string>();
  const engine = new MockEngine({
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
    removeItem: (key) => {
      data.delete(key);
    },
  });
  setMockEngine(engine);
  forgetAccess();
  return {
    engine,
    close() {
      setMockEngine(undefined);
    },
  };
}

test("data clients keep uploaded media, report error kinds and end the session on logout", async () => {
  const fixture = transport();
  try {
    assert.equal((await accounts.session()).state, "authenticated");
    assert.equal(await relationships.follow("suggested-hana"), "following");
    assert.equal(await relationships.unfollow("suggested-hana"), undefined);
    const bytes = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a2ioAAAAASUVORK5CYII=",
      "base64",
    );
    const uploaded = await media.upload(
      new File([bytes], "photo.png", { type: "image/png" }),
    );
    // A declared GIF is refused when the upload is issued (API: IMAGE_INVALID)…
    await assert.rejects(
      media.upload(new File([Buffer.from("GIF89a")], "moving.gif", { type: "image/gif" })),
      { code: "IMAGE_INVALID", kind: "invalid" },
    );
    // …one named PNG fails after the server reads its real format.
    await assert.rejects(
      media.upload(new File([Buffer.from("GIF89a")], "named.png", { type: "image/png" })),
      { code: "IMAGE_TYPE_UNSUPPORTED", kind: "invalid" },
    );
    const profile = await profiles.updateMe({ photoId: uploaded.id });
    assert.equal(profile.photo?.id, uploaded.id);
    await assert.rejects(places.get("missing"), { code: "NOT_FOUND", kind: "notFound" });
    await accounts.logout();
    await assert.rejects(profiles.me(), { code: "AUTHENTICATION_REQUIRED", kind: "unauthenticated" });
  } finally {
    fixture.close();
  }
});

test("Query shares concurrent reads and refreshes saved collections without changing another account's cache", async () => {
  const fixture = transport();
  const client = createQueryClient();
  let stop = () => {};
  try {
    let calls = 0;
    client.setQueryData(keys.session, await accounts.session());
    const options = {
      queryKey: keys.place(DEMO_SCOPE, "p1"),
      queryFn: async () => {
        calls++;
        return places.get("p1");
      },
    };
    const [first, second] = await Promise.all([
      client.fetchQuery(options),
      client.fetchQuery(options),
    ]);
    assert.deepEqual(first, second);
    assert.equal(calls, 1);
    const other = { ...first, savedMemberCount: 999 };
    client.setQueryData(keys.place("other", "p1"), other);
    const savedOptions = {
      queryKey: keys.records(DEMO_SCOPE, "saved"),
      queryFn: () => records.mine("saved"),
    };
    await client.fetchQuery(savedOptions);
    stop = new QueryObserver(client, savedOptions).subscribe(() => {});
    const record = await records.update("p1", {
      saved: true,
      memo: "남겨 둘 메모",
    });
    await updateRecordCache(client, DEMO_SCOPE, "p1", record);
    const saved = client.getQueryData<Awaited<ReturnType<typeof records.mine>>>(
      keys.records(DEMO_SCOPE, "saved"),
    )!;
    assert.equal(
      saved.items.filter((item) => item.place.id === "p1").length,
      1,
    );
    assert.equal(
      saved.items.find((item) => item.place.id === "p1")?.record.memo,
      "남겨 둘 메모",
    );
    assert.equal(
      client.getQueryData<PlaceDetail>(options.queryKey)?.savedMemberCount,
      (first.savedMemberCount ?? 0) + 1,
    );
    assert.deepEqual(client.getQueryData(keys.place("other", "p1")), other);
    assert.equal(
      client.getQueryState(keys.place("other", "p1"))?.isInvalidated,
      false,
    );
  } finally {
    stop();
    client.clear();
    fixture.close();
  }
});

test("follow updates invalidate the current account's feed while preserving unrelated cached data", async () => {
  const fixture = transport();
  const client = createQueryClient();
  try {
    client.setQueryData(keys.session, await accounts.session());
    const feedKey = keys.homeFeed(DEMO_SCOPE);
    await client.fetchQuery({ queryKey: feedKey, queryFn: () => feed.home() });
    client.setQueryData(["account", DEMO_SCOPE, "place-options"], { stable: true });
    client.setQueryData(keys.reviewFeed("other"), { items: [] });
    const cards = keys.profileCards(DEMO_SCOPE, "suggested-hana");
    const record = [...keys.profileRecords(DEMO_SCOPE, "suggested-hana"), "p6"];
    const unrelatedRecord = [...keys.profileRecords(DEMO_SCOPE, "friend-1"), "p1"];
    client.setQueryData(cards, [{ id: "p6" }]);
    client.setQueryData(record, { id: "record-suggested-hana" });
    client.setQueryData(unrelatedRecord, { id: "r1" });
    await relationships.follow("suggested-hana");
    await refreshRelationships(client, DEMO_SCOPE, "suggested-hana");
    assert.equal(client.getQueryState(feedKey)?.isInvalidated, true);
    assert.equal(client.getQueryData(cards), undefined);
    assert.equal(client.getQueryData(record), undefined);
    assert.deepEqual(client.getQueryData(unrelatedRecord), { id: "r1" });
    const refreshed = await client.fetchQuery({ queryKey: feedKey, queryFn: () => feed.home() });
    assert.ok(refreshed.items.some((item) => item.kind === "review" && item.entry.record.author.id === "suggested-hana"));
    assert.equal(
      client.getQueryState(["account", DEMO_SCOPE, "place-options"])?.isInvalidated,
      false,
    );
    assert.equal(
      client.getQueryState(keys.reviewFeed("other"))?.isInvalidated,
      false,
    );
  } finally {
    client.clear();
    fixture.close();
  }
});

test("a session transition removes private caches, including late in-flight responses", async () => {
  const fixture = transport();
  const client = createQueryClient();
  try {
    const session = await accounts.session();
    client.setQueryData<Session>(keys.session, session);
    client.setQueryData(keys.records(DEMO_SCOPE, "saved"), { private: true });
    let resolve!: (value: object) => void;
    const oldRequest = client
      .fetchQuery({
        queryKey: keys.myProfile(DEMO_SCOPE),
        queryFn: () =>
          new Promise<object>((done) => {
            resolve = done;
          }),
      })
      .catch(() => undefined);
    fixture.engine.selectIdentity("new");
    fixture.engine.simulateOAuthRedirect();
    const current = await synchronizeSession(client);
    assert.equal(current.state, "signupRequired");
    resolve({ private: true });
    await oldRequest;
    assert.equal(
      client.getQueryCache().findAll({ queryKey: ["account"] }).length,
      0,
    );
    assert.deepEqual(client.getQueryData(keys.session), current);
  } finally {
    client.clear();
    fixture.close();
  }
});

test("UI stores stay isolated and reset dialogs and toast without owning API data", () => {
  const first = createUIStore();
  const second = createUIStore();
  first.getState().setUtility("search");
  first.getState().setCreating(true);
  first.getState().notify("첫 알림");
  first.getState().notify("새 알림");
  assert.equal(first.getState().toast?.message, "새 알림");
  assert.equal(second.getState().utility, null);
  assert.equal(second.getState().toast, null);
  first.getState().reset();
  assert.equal(first.getState().utility, null);
  assert.equal(first.getState().creating, false);
  assert.equal(first.getState().toast, null);
});

test("late mutations cannot recreate private caches after logout", async () => {
  const fixture = transport();
  const client = createQueryClient();
  try {
    const detail = await places.get("p1");
    const record = await records.update("p1", { saved: true });
    client.setQueryData(keys.place(DEMO_SCOPE, "p1"), detail);
    client.setQueryData(keys.session, { state: "anonymous" });
    client.removeQueries({ queryKey: ["account"] });
    await updateRecordCache(client, DEMO_SCOPE, "p1", record);
    await refreshRelationships(client, DEMO_SCOPE, "suggested-hana");
    assert.equal(
      client.getQueryCache().findAll({ queryKey: ["account"] }).length,
      0,
    );
  } finally {
    client.clear();
    fixture.close();
  }
});

test("refreshScopes invalidates only the listed scopes of one account", async () => {
  const client = createQueryClient();
  client.setQueryData(keys.records(DEMO_SCOPE, "saved"), { items: [] });
  client.setQueryData(keys.placeOptions(DEMO_SCOPE), { categories: [] });
  client.setQueryData(keys.records("other", "saved"), { items: [] });
  await refreshScopes(client, DEMO_SCOPE, AFFECTED_BY.myRecord);
  assert.equal(client.getQueryState(keys.records(DEMO_SCOPE, "saved"))?.isInvalidated, true);
  assert.equal(client.getQueryState(keys.placeOptions(DEMO_SCOPE))?.isInvalidated, false);
  assert.equal(client.getQueryState(keys.records("other", "saved"))?.isInvalidated, false);
  client.clear();
});
