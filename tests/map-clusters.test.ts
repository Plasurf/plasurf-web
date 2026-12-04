import test from "node:test";
import assert from "node:assert/strict";
import { groupPoints } from "../src/features/places/map-clusters";

const point = (id: string, x: number, y: number) => ({ id, x, y });

test("pins within the radius are grouped, others stay single", () => {
  const groups = groupPoints([point("a", 0, 0), point("b", 10, 0), point("c", 100, 0)], 20);
  assert.deepEqual(groups, [["a", "b"], ["c"]]);
});

test("groups that would still overlap are merged, and each place is counted once", () => {
  // a+b centre at 7.5, c alone at 30: 22.5 apart, kept apart at radius 20.
  assert.deepEqual(groupPoints([point("a", 0, 0), point("b", 15, 0), point("c", 30, 0)], 20), [["a", "b"], ["c"]]);
  // At radius 25 the centres are close enough: one group of three.
  const merged = groupPoints([point("a", 0, 0), point("b", 15, 0), point("c", 30, 0), point("d", 200, 0)], 25);
  assert.deepEqual(merged, [["a", "b", "c"], ["d"]]);
  assert.equal(merged.flat().length, 4);
});

test("the selected place is never grouped", () => {
  const groups = groupPoints([point("a", 0, 0), point("b", 5, 0), point("c", 8, 0)], 20, new Set(["b"]));
  assert.deepEqual(groups, [["a", "c"], ["b"]]);
});

test("zooming in (points further apart) splits a group", () => {
  const near = groupPoints([point("a", 0, 0), point("b", 12, 0)], 20);
  const far = groupPoints([point("a", 0, 0), point("b", 24, 0)], 20);
  assert.equal(near.length, 1);
  assert.equal(far.length, 2);
});

test("count circles are larger than dots: groups merge within the larger radius", () => {
  const points = [point("a", 0, 0), point("b", 10, 0), point("c", 32, 0), point("d", 42, 0)];
  assert.deepEqual(groupPoints(points, 20), [["a", "b"], ["c", "d"]]);
  assert.deepEqual(groupPoints(points, 20, new Set(), 44), [["a", "b", "c", "d"]]);
});
