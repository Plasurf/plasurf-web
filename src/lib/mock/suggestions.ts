import type { ProfileInfo } from "./data";
import type { ReviewEntry } from "../data/types";
import { friends, places, profileSummary } from "./data";
import { seedTime } from "./seed-time";

// A local editorial selection; no recommendation endpoint is invented.
export const suggestedProfiles: {
  profile: ProfileInfo;
  placeId: string;
  review: string;
}[] = [
  {
    profile: {
      id: "suggested-hana",
      username: "hana.coffee",
      nickname: "하나",
      photo: null,
      bio: "좋은 커피와 조용한 창가를 찾아요.",
      followerCount: 82,
      followingCount: 39,
    },
    placeId: "p6",
    review:
      "진한 커피와 차분한 공간. 혼자 읽을 책을 한 권 챙겨 오면 더 좋겠어요.",
  },
  {
    profile: {
      id: "suggested-yujin",
      username: "yujin.pages",
      nickname: "유진",
      photo: null,
      bio: "서점과 전시를 천천히 둘러봅니다.",
      followerCount: 124,
      followingCount: 57,
    },
    placeId: "p3",
    review:
      "직접 고른 책들이 가득한 작은 서점. 오래 서서 책등을 읽게 되는 곳이에요.",
  },
  {
    profile: {
      id: "suggested-taeo",
      username: "taeo.walks",
      nickname: null,
      photo: null,
      bio: "동네의 산책길을 기록해요.",
      followerCount: 46,
      followingCount: 28,
    },
    placeId: "p5",
    review:
      "나무 그늘을 따라 걷기 좋은 오후. 서두르지 않고 한 바퀴 돌아봤어요.",
  },
  {
    profile: {
      id: "suggested-dana",
      username: "dana.table",
      nickname: "다나",
      photo: null,
      bio: "다시 가고 싶은 식탁을 모읍니다.",
      followerCount: 93,
      followingCount: 44,
    },
    placeId: "p8",
    review:
      "둘이 앉아 천천히 식사하기 좋았어요. 다음엔 다른 메뉴도 맛보고 싶네요.",
  },
];
export const suggestedFeed: ReviewEntry[] = suggestedProfiles.map((item) => {
  const place = places.find((p) => p.id === item.placeId)!;
  return {
    place,
    record: {
      id: `record-${item.profile.id}`,
      placeId: place.id,
      author: profileSummary(item.profile),
      rating: 4.5,
      review: item.review,
      photos: place.photo ? [place.photo] : [],
      updatedAt: seedTime("2026-11-30T05:00:00Z"),
      writtenAt: seedTime("2026-11-30T05:00:00Z"),
      version: "1",
    },
  };
});
export function savedByProfile(profileId: string, placeId: string) {
  if (friends.slice(0, 2).some((p) => p.id === profileId))
    return places.some((p) => p.id === placeId && p.savedByFollowing);
  return suggestedProfiles.some(
    (item) => item.profile.id === profileId && item.placeId === placeId,
  );
}
