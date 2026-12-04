import { places } from "../data";
import { DataError } from "../../data/errors";
import type { FeedItem, NewPost, Post, ReviewEntry } from "../../data/types";
import { normalizeText, textLength } from "../../data/text";
import { MAX_POST_PHOTOS } from "../../data/posts";
import { compareFeedItems } from "../../data/feed-order";
import { postSummary, type StoredPost } from "../posts";
import { ProfilesStore } from "./profiles";

/** Feed and posts (lib/data/feed.ts, posts.ts). */
export abstract class FeedStore extends ProfilesStore {
  feedReviews(): ReviewEntry[] {
    const account = this.account();
    return this.followingReviews(account).map((entry) => ({ ...entry, place: this.summary(entry.place, account) }));
  }

  homeFeed(): FeedItem[] {
    const account = this.account();
    // Posts of profiles I follow (and mine), as in the feed's review rule.
    const following = new Set([account.profile.id, ...account.followingIds]);
    const items: FeedItem[] = [
      ...this.feedReviews().map((entry): FeedItem => ({ kind: "review", entry })),
      ...this.visiblePosts(account).filter((post) => following.has(post.author.id)).map((post): FeedItem => ({ kind: "post", post })),
    ];
    return items.sort(compareFeedItems);
  }

  placePosts(placeId: string): Post[] {
    const account = this.account();
    if (!places.some(({ id }) => id === placeId))
      throw new DataError("NOT_FOUND", "장소를 찾을 수 없어요.", "notFound");
    return this.visiblePosts(account).filter((post) => post.place.id === placeId);
  }

  createPost({ placeId, text, photoIds }: NewPost): Post {
    const account = this.account();
    const place = places.find(({ id }) => id === placeId);
    if (!place) throw new DataError("NOT_FOUND", "게시글을 남길 장소를 찾을 수 없어요.", "notFound");
    const body = normalizeText(text ?? "");
    if (textLength(body) > 2000)
      throw new DataError("POST_TOO_LONG", "게시글은 2,000자 이하로 입력해 주세요.", "invalid");
    const photos = this.attachedPhotos(account, photoIds ?? [], MAX_POST_PHOTOS);
    if (!body && !photos.length)
      throw new DataError("POST_EMPTY", "글이나 사진을 추가해 주세요.", "invalid");
    const post: StoredPost = {
      id: `post-${crypto.randomUUID()}`,
      profileId: account.profile.id,
      placeId,
      text: body,
      photos,
      createdAt: new Date(this.now()).toISOString(),
    };
    const previous = this.db.posts;
    this.db.posts = [post, ...previous];
    try {
      this.persist();
    } catch (error) {
      this.db.posts = previous;
      throw error;
    }
    return postSummary(post, account.profile, place);
  }

}
