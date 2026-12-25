import { places } from "./catalog";
import { friends } from "./data";
import { seedTime } from "./seed-time";
import type { StoredPost } from "./store/model";

export const samplePosts: StoredPost[] = [
  {
    id: "sample-post-seongsu",
    profileId: friends[0].id,
    placeId: "p1",
    text: "오늘은 책 한 권이랑 노트만 챙겨 나왔어요. 창가에 앉아 해가 지는 걸 오래 봤어요.",
    photoIds: ["post-photo-seongsu"],
    createdAt: seedTime("2026-11-30T02:00:00Z"),
    updatedAt: seedTime("2026-11-30T02:00:00Z"),
    version: 1,
  },
  {
    id: "sample-post-walk",
    profileId: friends[2].id,
    placeId: "p5",
    text: "퇴근길에 서울숲에 들렀어요. 산책로에 겨울 냄새가 나기 시작하네요.",
    photoIds: [],
    createdAt: seedTime("2026-11-28T09:00:00Z"),
    updatedAt: seedTime("2026-11-28T09:00:00Z"),
    version: 1,
  },
  {
    id: "sample-post-books",
    profileId: friends[1].id,
    placeId: "p3",
    text: "지난번에 눈여겨봤던 책을 데려왔어요. 주말엔 소파에 앉아서 이 책부터 읽으려고요.",
    photoIds: [places[2].photoId!],
    createdAt: seedTime("2026-11-26T08:00:00Z"),
    updatedAt: seedTime("2026-11-26T08:00:00Z"),
    version: 1,
  },
];

/** Images only the sample posts show, by media id. */
export const postPhotoUrls: Record<string, string> = {
  "post-photo-seongsu": "/images/cafe-2.jpg",
};
