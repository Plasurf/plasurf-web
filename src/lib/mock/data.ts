import type { MyProfile, ProfileRef } from "../data/types";
import type { SeedReview, StoredRecord } from "./store/model";

import { places } from "./catalog";

/** A sample member as the mock keeps it (counts are its own, not the viewer's). */
export type ProfileInfo = ProfileRef & { bio: string | null; followerCount: number; followingCount: number };
export { places, categories, descriptions } from "./catalog";

export const demoProfile: MyProfile = {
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

export const friends: ProfileInfo[] = [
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
    nickname: null,
    photo: { id: "avatar-soomin", url: "/images/avatar-soomin.jpg" },
    bio: "자주 걷고 가끔 기록해요.",
    followerCount: 64,
    followingCount: 71,
  },
];

export function profileSummary(
  profile: ProfileInfo,
): ProfileRef {
  const { id, username, nickname, photo } = profile;
  return { id, username, nickname, photo };
}

/** Reviews by the friends the demo profile follows. */
export const feed: SeedReview[] = [
  {
    id: "r1",
    placeId: "p1",
    authorId: friends[0].id,
    rating: 4.5,
    text: "햇살이 드는 창가 자리가 정말 좋아요. 책 한 권 가져가서 한참을 읽다 왔어요. 라떼도 고소하고 공간도 조용해서, 혼자만 알고 싶은 곳 ☕",
    photoIds: [places[0].photoId!],
    createdAt: seedTime("2026-11-29T05:30:00Z"),
    updatedAt: seedTime("2026-11-29T05:30:00Z"),
    version: "1",
  },
  {
    id: "r2",
    placeId: "p3",
    authorId: friends[1].id,
    rating: 5,
    text: "산책하다 우연히 들어간 서점. 주인장님의 손글씨 추천을 따라 고른 책 한 권이 이번 주의 작은 행복이 됐어요.",
    photoIds: [places[2].photoId!],
    createdAt: seedTime("2026-11-28T07:00:00Z"),
    updatedAt: seedTime("2026-11-28T07:00:00Z"),
    version: "1",
  },
  {
    id: "r3",
    placeId: "p5",
    authorId: friends[2].id,
    rating: 4.5,
    text: "바쁘게 보낸 한 주 끝에는 역시 서울숲. 커피 한 잔 들고 천천히 걸으니 기분이 한결 가벼워졌어요. 🌿",
    photoIds: [places[4].photoId!],
    createdAt: seedTime("2026-11-27T04:00:00Z"),
    updatedAt: seedTime("2026-11-27T04:00:00Z"),
    version: "1",
  },
  {
    id: "r5",
    placeId: "p3",
    authorId: friends[0].id,
    rating: 4.5,
    text: "창가에 놓인 독립출판물이 좋았어요. 다음에는 산문집을 한 권 골라 오려고요.",
    photoIds: [],
    createdAt: seedTime("2026-11-26T07:00:00Z"),
    updatedAt: seedTime("2026-11-26T07:00:00Z"),
    version: "1",
  },
  {
    id: "r6",
    placeId: "p5",
    authorId: friends[1].id,
    rating: 4,
    text: "평일 오전이라 한산했어요. 연못에서 은행나무 길까지 걸으니 30분 정도 걸렸어요.",
    photoIds: [],
    createdAt: seedTime("2026-11-26T03:00:00Z"),
    updatedAt: seedTime("2026-11-26T03:00:00Z"),
    version: "1",
  },
  {
    id: "r7",
    placeId: "p8",
    authorId: friends[2].id,
    rating: 4.5,
    text: "늦은 저녁에 갔는데 조용해서 대화하기 좋았어요. 따뜻한 수프가 기억에 남아요.",
    photoIds: [],
    createdAt: seedTime("2026-11-25T07:00:00Z"),
    updatedAt: seedTime("2026-11-25T07:00:00Z"),
    version: "1",
  },
  {
    id: "r4",
    placeId: "p1",
    authorId: friends[1].id,
    rating: 4,
    text: "서울숲을 걷고 들렀어요. 창가에 앉아 골목을 바라보기 좋은 곳이에요.",
    photoIds: [],
    createdAt: seedTime("2026-11-23T06:00:00Z"),
    updatedAt: seedTime("2026-11-23T06:00:00Z"),
    version: "1",
  },
  {
    id: "r8",
    placeId: "p7",
    authorId: friends[2].id,
    rating: 4,
    text: "작은 물건 하나하나에 설명이 붙어 있어서 천천히 구경하게 돼요. 창가 조명이 예뻐요.",
    photoIds: [places[6].photoId!],
    createdAt: seedTime("2026-11-29T12:00:00Z"),
    updatedAt: seedTime("2026-11-29T12:00:00Z"),
    version: "1",
  },
];

import { seedTime } from "./seed-time";
import { defaultRecord } from "./store/model";

export function seedRecords(): Record<string, StoredRecord> {
  return {
    p2: {
      ...defaultRecord("p2"),
      saved: true,
      visitStatus: "wantToGo",
      visibility: "private",
      memo: "주말에 브런치 먹으러 가기",
    },
    p3: {
      ...defaultRecord("p3"),
      saved: true,
      visitStatus: "visited",
      visibility: "public",
      memo: "안쪽 자리가 조용해서 좋았던 곳",
      representativeReview: {
        id: "own-p3",
        rating: 4.5,
        text:
          "책을 고르는 시간이 이렇게 즐거울 줄이야. 다음에 또 들르고 싶어요.",
        photoIds: [],
        createdAt: seedTime("2026-11-28T07:00:00Z"),
        updatedAt: seedTime("2026-11-28T07:00:00Z"),
        restricted: false,
        version: "1",
      },
    },
    p5: {
      ...defaultRecord("p5"),
      saved: true,
      visitStatus: "visited",
      visibility: "public",
    },
    p8: {
      ...defaultRecord("p8"),
      saved: true,
      visitStatus: "wantToGo",
      visibility: "closeFriends",
    },
  };
}
