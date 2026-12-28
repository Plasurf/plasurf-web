import type * as Api from "../api/contract";
import type { StoredPlace } from "./store/model";

// Initial categories and their default icons (policy: 공용 장소 정보).
export const categories: Api.PlaceCategory[] = [
  { code: "restaurant", name: "음식점", iconCode: "utensils" },
  { code: "cafe", name: "카페·디저트", iconCode: "coffee" },
  { code: "bar", name: "술집", iconCode: "wine" },
  { code: "shopping", name: "쇼핑", iconCode: "shopping-bag" },
  { code: "services", name: "생활편의", iconCode: "scissors" },
  { code: "culture", name: "문화·여가", iconCode: "palette" },
  { code: "sports", name: "스포츠", iconCode: "dumbbell" },
  { code: "travel", name: "여행·숙박", iconCode: "plane" },
  { code: "health", name: "의료·건강", iconCode: "stethoscope" },
  { code: "education", name: "교육", iconCode: "graduation-cap" },
  { code: "other", name: "기타", iconCode: "map-pin" },
];

// Fictional sample places and stock photos: these are not live business listings.
const samples = [
  [
    "p1",
    "오후의 여백",
    "서울특별시 성동구 서울숲2길 18",
    37.5464,
    127.0434,
    "cafe",
    "cafe-1.jpg",
    128,
  ],
  [
    "p2",
    "파운드 서울",
    "서울특별시 성동구 연무장길 32",
    37.5432,
    127.0527,
    "cafe",
    "cafe-2.jpg",
    96,
  ],
  [
    "p3",
    "페이지 성수",
    "서울특별시 성동구 서울숲길 24",
    37.5498,
    127.0452,
    "shopping",
    "books.jpg",
    84,
  ],
  [
    "p4",
    "리틀 가든",
    "서울특별시 성동구 왕십리로 84",
    37.5448,
    127.0401,
    "restaurant",
    "restaurant.jpg",
    72,
  ],
  [
    "p5",
    "서울숲",
    "서울특별시 성동구 뚝섬로 273",
    37.5445,
    127.0374,
    "culture",
    "forest.jpg",
    246,
  ],
  [
    "p6",
    "온도 로스터스",
    "서울특별시 성동구 성수이로 68",
    37.5415,
    127.0571,
    "cafe",
    "coffee.jpg",
    61,
  ],
  [
    "p7",
    "오브젝트 룸",
    "서울특별시 성동구 성수일로 42",
    37.5475,
    127.0516,
    "culture",
    "gallery.jpg",
    53,
  ],
  [
    "p8",
    "테이블 포 투",
    "서울특별시 성동구 연무장5길 12",
    37.5454,
    127.0553,
    "restaurant",
    null,
    115,
  ],
  ["p9", "브루 랩 성수", "서울특별시 성동구 성수이로7길 21", 37.5441, 127.0498, "cafe", null, 14],
  ["p10", "종이와 잉크", "서울특별시 성동구 서울숲4길 9", 37.5487, 127.0478, "shopping", null, 9],
  ["p11", "한 그릇 식당", "서울특별시 성동구 연무장7길 15", 37.5426, 127.0462, "restaurant", "table.jpg", 188],
  ["p12", "뚝섬 피크닉 마당", "서울특별시 성동구 뚝섬로 290", 37.5408, 127.0425, "culture", null, 152],
  ["p13", "갤러리 소소", "서울특별시 성동구 성수일로8길 30", 37.5469, 127.0538, "culture", null, 37],
  ["p14", "골목 끝 바", "서울특별시 성동구 성수이로14길 6", 37.5451, 127.0559, "bar", null, 22],
  // Edge cases shared with the admin console's catalog (places 15~18).
  ["p15", "북촌 한옥 찻집", null, 37.5852, 126.9818, "cafe", null, 6],
  ["p16", "망원 한강 쉼터", null, 37.556, 126.895, "other", null, 11],
  ["p17", "탑동 바다 서점", null, 33.5156, 126.5219, "shopping", null, 3],
  ["p18", "신사 와인 셀러", "서울특별시 강남구 압구정로10길 5", 37.5243, 127.0227, "bar", null, 19],
  // One place for each category the places above leave empty.
  ["p19", "성수 수선실", "서울특별시 성동구 성수이로 51", 37.5422, 127.0548, "services", null, 8],
  ["p20", "볼더 하우스 성수", "서울특별시 성동구 연무장길 74", 37.5437, 127.0584, "sports", null, 17],
  ["p21", "숲길 게스트하우스", "서울특별시 성동구 서울숲6길 11", 37.5479, 127.0441, "travel", null, 12],
  ["p22", "서울숲 동물병원", "서울특별시 성동구 왕십리로 102", 37.5457, 127.0418, "health", null, 5],
  ["p23", "드로잉 아틀리에", "서울특별시 성동구 성수일로4길 19", 37.5459, 127.0523, "education", null, 10],
] as const;

export const descriptions: Record<string, string> = {
  p1: "커피 한 잔과 느리게 흐르는 오후. 창가에 앉아 잠시 나만의 여백을 만들어 보세요.",
  p2: "오래된 공간에 스며든 새로운 취향. 좋은 커피와 갓 구운 빵이 기다리는 곳.",
  p3: "우연히 만난 한 문장이 오래 남는 곳. 작은 출판사의 책과 다정한 이야기를 만나요.",
  p4: "제철 재료로 차려낸 싱그러운 한 끼. 도심 속 작은 정원에서 쉬어 가세요.",
  p5: "계절마다 다른 빛을 만나는 산책. 좋아하는 음악과 함께 나무 사이를 걸어요.",
  p6: "원두의 향부터 마지막 한 모금까지. 커피에 진심인 사람들의 작은 아지트.",
  p7: "일상의 물건을 새로운 시선으로. 느리게 구경하며 나만의 취향을 찾아보세요.",
  p8: "좋아하는 사람과 마주 앉는 저녁. 따뜻한 음식이 대화를 더 길게 만드는 곳.",
  p9: "매일 아침 직접 볶은 원두로 내리는 필터 커피. 작은 바 자리에서 바리스타와 이야기를 나눠요.",
  p10: "문구와 독립출판물을 함께 고르는 작은 가게. 손글씨 엽서를 써서 보낼 수도 있어요.",
  p11: "점심마다 줄이 생기는 한 그릇 밥집. 제철 반찬이 매주 바뀌어요.",
  p12: "돗자리를 펴고 쉬기 좋은 강변 잔디밭. 주말 오후에는 작은 플리마켓이 열려요.",
  p13: "젊은 작가의 작은 전시가 2주마다 바뀌는 공간. 창밖으로 성수 골목이 보여요.",
  p14: "늦은 저녁 조용히 한 잔 하기 좋은 작은 바. 계절 칵테일과 가벼운 안주가 있어요.",
  p15: "한옥 마당이 보이는 작은 찻집. 계절 차와 다식을 천천히 즐겨요.",
  p16: "강바람이 시원한 잔디 쉼터. 해 질 무렵 산책하기 좋아요.",
  p19: "바짓단 줄이기부터 가방 수선까지 맡기는 동네 수선집. 세탁물도 함께 받아요.",
  p20: "초보자 강습이 열리는 실내 볼더링장. 신발과 초크를 빌릴 수 있어요.",
  p21: "서울숲 산책길 옆 작은 게스트하우스. 아침에는 공용 주방에서 빵과 커피를 내줘요.",
  p22: "반려동물 진료와 예방접종을 하는 동네 동물병원. 주말 오전에도 문을 열어요.",
  p23: "소규모로 드로잉과 수채화를 배우는 원데이 클래스. 재료는 모두 준비돼 있어요.",
};

// Place details beyond the summary (policy: 공용 장소 정보). Regions follow
// the admin console's mock reverse geocoding: the dong when close to a known
// centre, only the district a little further, nothing otherwise.
const DONG_CENTERS = [
  { sido: "서울특별시", sigungu: "성동구", eupmyeondong: "성수1가1동", latitude: 37.5468, longitude: 127.043 },
  { sido: "서울특별시", sigungu: "성동구", eupmyeondong: "성수1가2동", latitude: 37.544, longitude: 127.051 },
  { sido: "서울특별시", sigungu: "성동구", eupmyeondong: "성수2가1동", latitude: 37.543, longitude: 127.056 },
  { sido: "서울특별시", sigungu: "성동구", eupmyeondong: "성수2가3동", latitude: 37.547, longitude: 127.056 },
  { sido: "서울특별시", sigungu: "마포구", eupmyeondong: "서교동", latitude: 37.5555, longitude: 126.919 },
  { sido: "서울특별시", sigungu: "종로구", eupmyeondong: "삼청동", latitude: 37.585, longitude: 126.982 },
  { sido: "서울특별시", sigungu: "강남구", eupmyeondong: "신사동", latitude: 37.524, longitude: 127.023 },
];

function regionOf({ latitude, longitude }: Api.Position): Api.Region | null {
  const km = (c: (typeof DONG_CENTERS)[number]) => {
    const rad = Math.PI / 180;
    const h = Math.sin(((c.latitude - latitude) * rad) / 2) ** 2 +
      Math.cos(latitude * rad) * Math.cos(c.latitude * rad) * Math.sin(((c.longitude - longitude) * rad) / 2) ** 2;
    return 2 * 6371 * Math.asin(Math.sqrt(h));
  };
  const nearest = DONG_CENTERS.map((c) => ({ c, d: km(c) })).sort((a, b) => a.d - b.d)[0];
  if (nearest.d > 4) return null;
  const { sido, sigungu, eupmyeondong } = nearest.c;
  return { sido, sigungu, eupmyeondong: nearest.d <= 0.8 ? eupmyeondong : null };
}

const extra: Record<string, { lotAddress?: string; locationDetail?: string; photos?: string[] }> = {
  p1: { photos: ["cafe-1.jpg", "coffee.jpg"] },
  p3: { photos: ["books.jpg", "gallery.jpg"] },
  p11: { photos: ["table.jpg", "restaurant.jpg"] },
  p15: { lotAddress: "서울특별시 종로구 삼청동 35-1", locationDetail: "골목 안쪽 파란 대문" },
  p18: { lotAddress: "서울특별시 강남구 신사동 535-12", locationDetail: "지하 1층\n건물 왼쪽 계단으로 내려오세요" },
};

export const places: StoredPlace[] = (samples as readonly (readonly [string, string, string | null, number, number, string, string | null, number])[]).map(
  ([id, name, roadAddress, latitude, longitude, category, photo, count]) => {
    const more = extra[id] ?? {};
    const position = { latitude, longitude };
    return {
      id,
      name,
      roadAddress,
      lotAddress: more.lotAddress ?? null,
      region: regionOf(position),
      position,
      primaryCategory: categories.find((item) => item.code === category)!,
      // One closed and one temporarily closed example (policy: 영업 상태).
      businessStatus: id === "p8" ? "closed" : id === "p12" ? "temporarilyClosed" : "operating",
      photo: photo ? { url: `/images/${photo}` } : null,
      locationDetail: more.locationDetail ?? null,
      description: descriptions[id] || null,
      photos: more.photos?.map((file) => ({ url: `/images/${file}` })) ?? (photo ? [{ url: `/images/${photo}` }] : []),
      additionalCategories: [],
      photoId: photo ? `photo-${id}` : null,
      savedProfileCount: count,
    };
  },
);

/** The places' card photos as member images (seed reviews and posts show them). */
export const placePhotoUrls: Record<string, string> = Object.fromEntries(
  places.flatMap(({ photoId, photo }) => photoId && photo ? [[photoId, photo.url]] : []),
);
