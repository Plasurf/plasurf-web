import type { Place, Schema } from "../api/types";

export const types: Schema["PlaceType"][] = [
  { code: "cafe", name: "카페", iconCode: "coffee" },
  { code: "restaurant", name: "음식점", iconCode: "utensils" },
  { code: "bookstore", name: "서점", iconCode: "book" },
  { code: "culture", name: "문화 공간", iconCode: "palette" },
  { code: "park", name: "공원", iconCode: "trees" },
];

// Fictional sample places and stock photos: these are not live business listings.
const samples = [
  [
    "p1",
    "오후의 여백",
    "서울 성동구 서울숲2길 18",
    37.5464,
    127.0434,
    "cafe",
    "cafe-1.jpg",
    128,
  ],
  [
    "p2",
    "파운드 서울",
    "서울 성동구 연무장길 32",
    37.5432,
    127.0527,
    "cafe",
    "cafe-2.jpg",
    96,
  ],
  [
    "p3",
    "페이지 성수",
    "서울 성동구 서울숲길 24",
    37.5498,
    127.0452,
    "bookstore",
    "books.jpg",
    84,
  ],
  [
    "p4",
    "리틀 가든",
    "서울 성동구 왕십리로 84",
    37.5448,
    127.0401,
    "restaurant",
    "restaurant.jpg",
    72,
  ],
  [
    "p5",
    "서울숲",
    "서울 성동구 뚝섬로 273",
    37.5445,
    127.0374,
    "park",
    "forest.jpg",
    246,
  ],
  [
    "p6",
    "온도 로스터스",
    "서울 성동구 성수이로 68",
    37.5415,
    127.0571,
    "cafe",
    "coffee.jpg",
    61,
  ],
  [
    "p7",
    "오브젝트 룸",
    "서울 성동구 성수일로 42",
    37.5475,
    127.0516,
    "culture",
    "gallery.jpg",
    53,
  ],
  [
    "p8",
    "테이블 포 투",
    "서울 성동구 연무장5길 12",
    37.5454,
    127.0553,
    "restaurant",
    null,
    115,
  ],
] as const;

export const places: Place[] = samples.map(
  ([id, name, address, latitude, longitude, type, photo, count]) => ({
    id,
    name,
    address,
    position: { latitude, longitude },
    primaryType: types.find((t) => t.code === type)!,
    businessStatus: "operating",
    photo: photo ? { id: `photo-${id}`, url: `/images/${photo}` } : null,
    savedByMe: false,
    savedByFollowing: ["p1", "p2", "p3", "p5"].includes(id),
    savedMemberCount: count,
  }),
);

export const descriptions: Record<string, string> = {
  p1: "커피 한 잔과 느리게 흐르는 오후. 창가에 앉아 잠시 나만의 여백을 만들어 보세요.",
  p2: "오래된 공간에 스며든 새로운 취향. 좋은 커피와 갓 구운 빵이 기다리는 곳.",
  p3: "우연히 만난 한 문장이 오래 남는 곳. 작은 출판사의 책과 다정한 이야기를 만나요.",
  p4: "제철 재료로 차려낸 싱그러운 한 끼. 도심 속 작은 정원에서 쉬어 가세요.",
  p5: "계절마다 다른 빛을 만나는 산책. 좋아하는 음악과 함께 나무 사이를 걸어요.",
  p6: "원두의 향부터 마지막 한 모금까지. 커피에 진심인 사람들의 작은 아지트.",
  p7: "일상의 물건을 새로운 시선으로. 느리게 구경하며 나만의 취향을 찾아보세요.",
  p8: "좋아하는 사람과 마주 앉는 저녁. 따뜻한 음식이 대화를 더 길게 만드는 곳.",
};
