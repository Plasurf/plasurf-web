import type {
  FeedEntry,
  Place,
  PlaceRecord,
  Profile,
  Schema,
} from "../api/types";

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
    "table.jpg",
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
    photo: { id: `photo-${id}`, url: `/images/${photo}` },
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

export const demoProfile: Profile = {
  id: "profile-demo",
  username: "slow.surfer",
  nickname: "서퍼",
  photo: null,
  bio: "천천히 걷고, 오래 머물고 싶은 곳을 모아요. ☕",
  followerCount: 24,
  followingCount: 18,
  visibility: "public",
  restricted: false,
};

export const friends: Schema["ProfileInfo"][] = [
  {
    id: "friend-1",
    username: "jiyoon.zip",
    nickname: "지윤",
    photo: { id: "avatar-jiyoon", url: "/images/avatar-jiyoon.jpg" },
    bio: "책과 커피가 있는 곳이면 어디든",
    followerCount: 142,
    followingCount: 86,
  },
  {
    id: "friend-2",
    username: "min.seoul",
    nickname: "민수",
    photo: { id: "avatar-minsu", url: "/images/avatar-minsu.jpg" },
    bio: "서울의 골목을 수집합니다.",
    followerCount: 86,
    followingCount: 52,
  },
  {
    id: "friend-3",
    username: "soom.days",
    nickname: "수민",
    photo: { id: "avatar-soomin", url: "/images/avatar-soomin.jpg" },
    bio: "자주 걷고 가끔 기록해요.",
    followerCount: 64,
    followingCount: 71,
  },
];

export function profileSummary(
  profile: Schema["ProfileInfo"],
): Schema["ProfileSummary"] {
  const { id, username, nickname, photo } = profile;
  return { id, username, nickname, photo };
}

export const feed: FeedEntry[] = [
  {
    place: places[0],
    record: {
      id: "r1",
      placeId: "p1",
      author: profileSummary(friends[0]),
      rating: 4.5,
      review:
        "햇살이 드는 창가 자리가 정말 좋아요. 책 한 권 가져가서 한참을 읽다 왔어요. 라떼도 고소하고 공간도 조용해서, 혼자만 알고 싶은 곳 ☕",
      photos: [places[0].photo!],
      updatedAt: "2026-11-29T05:30:00Z",
    },
  },
  {
    place: places[2],
    record: {
      id: "r2",
      placeId: "p3",
      author: profileSummary(friends[1]),
      rating: 5,
      review:
        "산책하다 우연히 들어간 서점. 주인장님의 손글씨 추천을 따라 고른 책 한 권이 이번 주의 작은 행복이 됐어요.",
      photos: [places[2].photo!],
      updatedAt: "2026-11-28T07:00:00Z",
    },
  },
  {
    place: places[4],
    record: {
      id: "r3",
      placeId: "p5",
      author: profileSummary(friends[2]),
      rating: 4.5,
      review:
        "바쁘게 보낸 한 주 끝에는 역시 서울숲. 커피 한 잔 들고 천천히 걸으니 기분이 한결 가벼워졌어요. 🌿",
      photos: [places[4].photo!],
      updatedAt: "2026-11-27T04:00:00Z",
    },
  },
];

export function emptyRecord(placeId: string): PlaceRecord {
  return {
    placeId,
    saved: false,
    savedPlaceIconCode: null,
    memo: null,
    visitStatus: null,
    visibility: null,
    representativeRecord: null,
  };
}

export function seedRecords(): Record<string, PlaceRecord> {
  return {
    p2: {
      ...emptyRecord("p2"),
      saved: true,
      visitStatus: "wantToGo",
      visibility: "private",
      memo: "주말에 브런치 먹으러 가기",
    },
    p3: {
      ...emptyRecord("p3"),
      saved: true,
      visitStatus: "visited",
      visibility: "public",
      memo: "안쪽 자리가 조용해서 좋았던 곳",
      representativeRecord: {
        id: "own-p3",
        rating: 4.5,
        review:
          "책을 고르는 시간이 이렇게 즐거울 줄이야. 다음에 또 들르고 싶어요.",
        photos: [],
        updatedAt: "2026-11-28T07:00:00Z",
        restricted: false,
      },
    },
    p5: {
      ...emptyRecord("p5"),
      saved: true,
      visitStatus: "visited",
      visibility: "public",
    },
    p8: {
      ...emptyRecord("p8"),
      saved: true,
      visitStatus: "wantToGo",
      visibility: "closeFriends",
    },
  };
}
