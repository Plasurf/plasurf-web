import assert from "node:assert/strict";
import test from "node:test";
import { placeAddresses, placeAddressLine, regionName, shortRegionName, typeAndAddress } from "../src/features/places/location";

// Member screens' address text (policy: 회원 화면의 주소 표기; web: 장소 주소와 방문 안내).

const seoul = { sido: "서울특별시", sigungu: "성동구", eupmyeondong: "성수1가1동" };

test("the area name joins every confirmed level in order", () => {
  assert.equal(regionName(seoul), "서울특별시 성동구 성수1가1동");
  assert.equal(regionName({ sido: "서울특별시", sigungu: null, eupmyeondong: "성수1가1동" }), "서울특별시 성수1가1동");
  assert.equal(regionName({ sido: null, sigungu: null, eupmyeondong: null }), null);
  assert.equal(regionName(null), null);
  assert.equal(shortRegionName(seoul), "성동구 성수1가1동");
});

test("a list line picks the road address, then the lot-number one, then the area", () => {
  assert.equal(placeAddressLine({ address: "서울특별시 성동구 연무장길 12", lotAddress: "서울특별시 성동구 성수동2가 1", region: seoul }), "성동구 연무장길 12");
  assert.equal(placeAddressLine({ address: null, lotAddress: "서울특별시 성동구 성수동2가 1", region: seoul }), "성동구 성수동2가 1");
  assert.equal(placeAddressLine({ address: null, lotAddress: null, region: seoul }), "서울특별시 성동구 성수1가1동");
  assert.equal(placeAddressLine({ address: null, lotAddress: null, region: null }), null);
});

test("a list line drops the 시·도 only when the address starts with exactly it and a space", () => {
  const line = (address: string, sido: string | null) => placeAddressLine({ address, lotAddress: null, region: { sido, sigungu: null, eupmyeondong: null } });
  assert.equal(line("서울 성동구 연무장길 12", "서울특별시"), "서울 성동구 연무장길 12", "an abbreviation is no exact match");
  assert.equal(line("서울특별시성동구 연무장길 12", "서울특별시"), "서울특별시성동구 연무장길 12", "no space after it");
  assert.equal(line("서울특별시 성동구 연무장길 12", null), "서울특별시 성동구 연무장길 12", "no confirmed 시·도");
  assert.equal(line("경기도 성남시 분당구 판교역로 1", "서울특별시"), "경기도 성남시 분당구 판교역로 1");
  assert.equal(line("서울특별시", "서울특별시"), "서울특별시", "nothing after it");
});

test("the detail shows the full road address with the lot-number one to unfold, else what is known", () => {
  assert.deepEqual(placeAddresses({ address: "서울특별시 성동구 연무장길 12", lotAddress: "서울특별시 성동구 성수동2가 1", region: seoul }),
    { kind: "address", main: "서울특별시 성동구 연무장길 12", lot: "서울특별시 성동구 성수동2가 1" });
  assert.deepEqual(placeAddresses({ address: "서울특별시 성동구 연무장길 12", lotAddress: null, region: seoul }),
    { kind: "address", main: "서울특별시 성동구 연무장길 12", lot: null });
  assert.deepEqual(placeAddresses({ address: null, lotAddress: "서울특별시 성동구 성수동2가 1", region: seoul }),
    { kind: "address", main: "서울특별시 성동구 성수동2가 1", lot: null });
  assert.deepEqual(placeAddresses({ address: null, lotAddress: null, region: seoul }), { kind: "region", text: "서울특별시 성동구 성수1가1동" });
  assert.deepEqual(placeAddresses({ address: null, lotAddress: null, region: null }), { kind: "none" });
});

test("a type and address line leaves out a missing address", () => {
  assert.equal(typeAndAddress("카페", { address: "서울특별시 성동구 연무장길 12", region: seoul }), "카페 · 성동구 연무장길 12");
  assert.equal(typeAndAddress("카페", { address: null, lotAddress: null, region: null }), "카페");
});
