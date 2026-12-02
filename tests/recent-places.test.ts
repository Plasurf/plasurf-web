import test from "node:test";
import assert from "node:assert/strict";
import { recentPlaces } from "../src/features/home/recent-places";
import { feed } from "../src/lib/mock/data";

test("the home map keeps only the latest record per place within seven days", () => {
  const now = Date.parse("2026-12-05T07:00:00Z");
  const latest = {
    place: feed[0].place,
    record: { ...feed[0].record, id: "later", updatedAt: "2026-12-04T01:00:00Z" },
  };
  const future = {
    place: feed[2].place,
    record: { ...feed[2].record, updatedAt: "2026-12-06T00:00:00Z" },
  };
  const invalid = {
    place: feed[2].place,
    record: { ...feed[2].record, updatedAt: "invalid" },
  };

  assert.deepEqual(recentPlaces([latest, ...feed.slice().reverse(), future, invalid], now), [latest, feed.at(-1), feed[1]]);
});
