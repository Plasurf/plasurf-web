import { places } from "../data";
import { DataError } from "../../data/errors";
import type { FeedItem, MediaRef, NewPost, Post, PostChange, ReviewEntry } from "../../data/types";
import { normalizeText, textLength } from "../../data/text";
import { MAX_POST_PHOTOS, MAX_POST_TEXT } from "../../data/posts";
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
    // Posts of profiles I follow, as in the feed's review rule (policy: 홈 피드).
    const following = new Set(account.followingIds);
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

  getPost(postId: string): Post {
    const post = this.visiblePosts(this.account()).find(({ id }) => id === postId);
    if (!post) throw new DataError("POST_NOT_FOUND", "게시글을 찾을 수 없어요.", "notFound");
    return post;
  }

  updatePost(postId: string, change: PostChange): Post {
    const account = this.account();
    const index = this.myPostIndex(postId);
    const current = this.db.posts[index];
    if ("placeId" in change)
      throw new DataError("VALIDATION_FAILED", "게시글의 장소는 바꿀 수 없어요.", "invalid");
    const text = change.text === undefined ? current.text : normalizeText(change.text);
    if (textLength(text) > MAX_POST_TEXT)
      throw new DataError("POST_TOO_LONG", "게시글은 2,000자 이하로 입력해 주세요.", "invalid");
    let photos: MediaRef[] = current.photos;
    if (change.photoIds !== undefined) {
      const ids = change.photoIds;
      if (!Array.isArray(ids) || ids.length > MAX_POST_PHOTOS || new Set(ids).size !== ids.length)
        throw new DataError("VALIDATION_FAILED", `사진은 중복 없이 최대 ${MAX_POST_PHOTOS}장까지 첨부할 수 있어요.`, "invalid");
      // Photos already on the post stay attachable; new ones must be mine.
      const kept = new Map(current.photos.map((photo) => [photo.id, photo]));
      const added = this.attachedPhotos(account, ids.filter((id) => !kept.has(id)), MAX_POST_PHOTOS);
      photos = ids.map((id) => kept.get(id) ?? added.find((photo) => photo.id === id)!);
    }
    if (!text && !photos.length)
      throw new DataError("POST_EMPTY", "글이나 사진을 남겨 주세요.", "invalid");
    const place = places.find(({ id }) => id === current.placeId);
    if (!place) throw new DataError("POST_NOT_FOUND", "게시글을 찾을 수 없어요.", "notFound");
    const changed = text !== current.text || photos.map(({ id }) => id).join() !== current.photos.map(({ id }) => id).join();
    if (!changed) return postSummary(current, account.profile, place);
    const next: StoredPost = {
      ...current, text, photos, updatedAt: new Date(this.now()).toISOString(), version: (current.version ?? 1) + 1,
    };
    const previous = this.db.posts;
    this.db.posts = previous.map((post, at) => at === index ? next : post);
    try {
      this.persist();
    } catch (error) {
      this.db.posts = previous;
      throw error;
    }
    return postSummary(next, account.profile, place);
  }

  deletePost(postId: string) {
    const index = this.myPostIndex(postId);
    const previous = this.db.posts;
    this.db.posts = previous.filter((_, at) => at !== index);
    try {
      this.persist();
    } catch (error) {
      this.db.posts = previous;
      throw error;
    }
  }

  /** Where my post is in db.posts; a post I can't see is missing, someone else's is not mine. */
  private myPostIndex(postId: string) {
    const account = this.account();
    const index = this.db.posts.findIndex(({ id }) => id === postId);
    const mine = index >= 0 && this.db.posts[index].profileId === account.profile.id;
    if (mine) return index;
    if (!this.visiblePosts(account).some(({ id }) => id === postId))
      throw new DataError("POST_NOT_FOUND", "게시글을 찾을 수 없어요.", "notFound");
    throw new DataError("POST_NOT_YOURS", "내 게시글만 고치거나 지울 수 있어요.", "forbidden");
  }
}
