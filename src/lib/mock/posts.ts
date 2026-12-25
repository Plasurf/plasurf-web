import type { ProfileInfo } from "./data";
import type { Post } from "../data/types";
import type { StoredPlace } from "./store/model";
import { places } from "./catalog";
import { friends, profileSummary } from "./data";
import { seedTime } from "./seed-time";

export type StoredPost = Pick<Post, "id" | "text" | "photos" | "createdAt"> & {
  profileId: string;
  placeId: string | null;
  /** Set on the first edit (older saved posts have neither). */
  updatedAt?: string;
  version?: number;
};

export const samplePosts: StoredPost[] = [
  {
    id: "sample-post-seongsu",
    profileId: friends[0].id,
    placeId: "p1",
    text: "오늘은 책 한 권이랑 노트만 챙겨 나왔어요. 창가에 앉아 해가 지는 걸 오래 봤어요.",
    photos: [{ id: "post-photo-seongsu", url: "/images/cafe-2.jpg" }],
    createdAt: seedTime("2026-11-30T02:00:00Z"),
  },
  {
    id: "sample-post-walk",
    profileId: friends[2].id,
    placeId: "p5",
    text: "퇴근길에 서울숲에 들렀어요. 산책로에 겨울 냄새가 나기 시작하네요.",
    photos: [],
    createdAt: seedTime("2026-11-28T09:00:00Z"),
  },
  {
    id: "sample-post-books",
    profileId: friends[1].id,
    placeId: "p3",
    text: "지난번에 눈여겨봤던 책을 데려왔어요. 주말엔 소파에 앉아서 이 책부터 읽으려고요.",
    photos: [{ id: places[2].photoId!, url: places[2].photo!.url }],
    createdAt: seedTime("2026-11-26T08:00:00Z"),
  },
];

export function postSummary(post: StoredPost, author: ProfileInfo, place: StoredPlace): Post {
  const { profileId: _profileId, placeId: _placeId, updatedAt, version, ...content } = post;
  return {
    ...content,
    updatedAt: updatedAt ?? post.createdAt,
    version: String(version ?? 1),
    author: profileSummary(author),
    place: { id: place.id, name: place.name, address: place.roadAddress },
  };
}
