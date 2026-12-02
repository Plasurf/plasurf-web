import assert from "node:assert/strict";
import test from "node:test";
import { containsPosition, revealOffset, snapArea } from "../src/features/places/map-area";

const view = (south: number, west: number, north: number, east: number) => ({
  bounds: { south, west, north, east },
  center: { latitude: (south + north) / 2, longitude: (west + east) / 2 },
});

test("snapped bounds contain the view and absorb small pans", () => {
  const a = snapArea(view(37.5401, 127.0352, 37.5489, 127.0518));
  const b = snapArea(view(37.5403, 127.0355, 37.5491, 127.0519));
  assert.deepEqual(a, b, "a pan within the grid cell hits the same request");
  const c = snapArea(view(37.5403, 127.0355, 37.5491, 127.0521));
  assert.ok(c.bounds.east > a.bounds.east, "crossing a grid line widens the request");
  for (const [lat, lng] of [[37.5401, 127.0352], [37.5489, 127.0518]])
    assert.ok(containsPosition(a, { latitude: lat, longitude: lng }));
});

test("the grid scales with zoom", () => {
  const near = snapArea(view(37.54, 127.03, 37.55, 127.05));
  const city = snapArea(view(37.4, 126.8, 37.7, 127.2));
  const nearStep = near.bounds.north - near.bounds.south;
  const cityStep = city.bounds.north - city.bounds.south;
  assert.ok(cityStep > nearStep * 10);
  assert.ok(city.bounds.south <= 37.4 && city.bounds.east >= 127.2);
});

test("snapping stays inside the world", () => {
  const world = snapArea(view(-89.9, -179.9, 89.9, 179.9));
  assert.ok(world.bounds.south >= -90 && world.bounds.north <= 90);
  assert.ok(world.bounds.west >= -180 && world.bounds.east <= 180);
});

test("reveal moves only a hidden point, and centres it in the visible part", () => {
  const safe = { top: 48, bottom: 330, left: 48, right: 310 };
  assert.equal(revealOffset({ x: 150, y: 200 }, safe), null, "already visible: the map stays");
  // Under a card row below y=330: move the map so the pin lands mid-way.
  assert.deepEqual(revealOffset({ x: 179, y: 450 }, safe), { dx: 0, dy: 261 });
  assert.deepEqual(revealOffset({ x: -20, y: 189 }, safe), { dx: -199, dy: 0 });
  assert.equal(revealOffset({ x: 10, y: 10 }, { top: 100, bottom: 90, left: 0, right: 10 }), null, "no visible area");
});
