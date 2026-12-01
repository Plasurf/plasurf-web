import type { FeedEntry, PlaceRecord, Profile, Schema } from "../api/types";

import { places } from "../../features/places/catalog";
export { places, types, descriptions } from "../../features/places/catalog";

export const demoProfile: Profile = {
  id: "profile-demo",
  username: "slow.surfer",
  nickname: "서퍼",
  photo: null,
  bio: "천천히 걷고, 오래 머물고 싶은 곳을 모아요. ☕",
  followerCount: 24,
  followingCount: 3,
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
