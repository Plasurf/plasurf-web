import assert from "node:assert/strict";
import test from "node:test";
import { buildCollections, buildTypeShelves, nearbyMapHref, parseCenter, placesOfType } from "../src/features/explore/curation";
import { places, types } from "../src/lib/mock/catalog";

test("curation groups following places and hides saved ones from the popular shelf", () => {
  const collections = buildCollections(places, new Set(["p5"]));
  const following = collections.find((c) => c.id === "following")!;
  const popular = collections.find((c) => c.id === "popular")!;
  assert.deepEqual(following.places.map((p) => p.id), ["p5", "p11", "p1", "p2", "p3"]);
  assert.ok(!popular.places.some((p) => p.id === "p5"));
  assert.ok(popular.places.every((p, i, all) => i === 0 || all[i - 1].savedMemberCount >= p.savedMemberCount));
});

test("empty discovery yields no collections or shelves", () => {
  assert.deepEqual(buildCollections([], new Set()), []);
  assert.deepEqual(buildTypeShelves([], types), []);
});

test("type shelves count places and fall back past photo-less covers", () => {
  const restaurant = buildTypeShelves(places, types).find((s) => s.type.code === "restaurant")!;
  assert.equal(restaurant.count, 3);
  assert.equal(restaurant.cover, "/images/table.jpg");
  const culture = buildTypeShelves(places, types).find((s) => s.type.code === "culture")!;
  assert.equal(culture.cover, "/images/gallery.jpg");
});

test("places of a type are ordered by how many people saved them", () => {
  assert.deepEqual(placesOfType(places, "cafe").map((p) => p.id), ["p1", "p2", "p6", "p9"]);
  assert.deepEqual(placesOfType(places, "unknown"), []);
});

test("nearby map link round-trips its centre and rejects invalid input", () => {
  const href = nearbyMapHref({ latitude: 37.54981234, longitude: 127.0452 });
  assert.equal(href, "/explore?display=map&at=37.54981,127.04520");
  const at = new URL(href, "http://x").searchParams.get("at");
  assert.deepEqual(parseCenter(at), { latitude: 37.54981, longitude: 127.0452 });
  assert.equal(parseCenter("abc"), undefined);
  assert.equal(parseCenter("91,10"), undefined);
  assert.equal(parseCenter(null), undefined);
});
