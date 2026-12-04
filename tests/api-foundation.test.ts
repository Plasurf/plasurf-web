import test from "node:test";
import assert from "node:assert/strict";
import { MockEngine } from "../src/lib/mock/engine";
import { setMockEngine } from "../src/lib/mock/instance";
import { forgetAccess } from "../src/lib/api/session";
import { API_BASE_URL, ok, toDataError, usesFakeServer } from "../src/lib/api/client";
import { fakeFetch } from "../src/lib/api/fake/server";
import { apiMedia, accessPaths } from "../src/lib/api/fake/media";
import { mediaUrl } from "../src/lib/api/media";
import { DataError } from "../src/lib/data/errors";
import { dataClient } from "../src/lib/data/run";
import "../src/lib/data/mock";

// The member API plumbing: the fake server's routing and errors, image
// downloads, and the data client runner.

function useEngine() {
  const data = new Map<string, string>();
  const engine = new MockEngine({
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  });
  setMockEngine(engine);
  forgetAccess();
  return engine;
}

test("without a configured base URL the fake server answers", () => {
  assert.equal(usesFakeServer, true);
  assert.match(API_BASE_URL, /\/api\/v1$/);
});

test("an unknown route answers 404 with a request id", async () => {
  useEngine();
  const response = await fakeFetch(new Request(`${API_BASE_URL}/no/such/route`));
  assert.equal(response.status, 404);
  const body = await response.json();
  assert.equal(body.code, "FAKE_ROUTE_MISSING");
  assert.equal(body.requestId, response.headers.get("X-Request-Id"));
});

test("store errors keep their code and come back as the same kind", async () => {
  useEngine();
  const response = await fakeFetch(new Request(`${API_BASE_URL}/media/missing/preview`));
  assert.equal(response.status, 404);
  const error = toDataError(response.status, await response.json());
  assert.equal(error.code, "NOT_FOUND");
  assert.equal(error.kind, "notFound");
});

test("ok() turns an error response into a DataError", async () => {
  const response = new Response(JSON.stringify({ code: "REVIEW_CHANGED", message: "바뀌었어요.", requestId: "r" }), { status: 409 });
  await assert.rejects(ok(Promise.resolve({ error: await response.clone().json(), response })), (error: unknown) =>
    error instanceof DataError && error.kind === "conflict" && error.code === "REVIEW_CHANGED");
  await assert.rejects(ok(Promise.reject(new TypeError("fetch failed"))), (error: unknown) =>
    error instanceof DataError && error.code === "NETWORK_UNAVAILABLE");
});

test("member images resolve through their access path", async () => {
  useEngine();
  const ref = apiMedia({ id: "media-1", url: "data:image/png;base64,AAAA" }, accessPaths.reviewPhoto("review-1", "media-1"));
  assert.equal(ref.accessPath, "/representative-reviews/review-1/photos/media-1");
  assert.equal(await mediaUrl(ref.accessPath), "data:image/png;base64,AAAA");
});

test("data clients apply the Mock panel's failures", async () => {
  const engine = useEngine();
  engine.settings().failures["probe.read"] = "forbidden";
  const probe = dataClient("probe", { read: async () => "value" });
  await assert.rejects(probe.read(), (error: unknown) => error instanceof DataError && error.kind === "forbidden");
  delete engine.settings().failures["probe.read"];
  assert.equal(await probe.read(), "value");
  setMockEngine(undefined);
});
