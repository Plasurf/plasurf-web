import { places } from "../data";
import { DataError } from "../../data/errors";
import type * as Api from "../../api/contract";
import type { MediaRef, NewPost, Page as DataPage, Post, PostChange } from "../../data/types";
import { normalizeText, textLength } from "../../data/text";
import { MAX_POST_PHOTOS, MAX_POST_TEXT, POST_KEY_HOURS } from "../../data/posts";
import { postSummary, type StoredPost } from "../posts";
import { ProfilesStore } from "./profiles";
import { DEFAULT_PAGE, tooLong } from "./core";

/** Feed and posts (lib/data/feed.ts, posts.ts). */
export abstract class FeedStore extends ProfilesStore {
  /** Reviews by the profiles I follow that I may see, newest change first (API: FollowingReviewPage items). */
  feedReviews(): { place: Api.PlaceSummary; review: Api.RepresentativeReview }[] {
    const account = this.account();
    return this.followingReviews(account).map(({ place, review }) => ({ place: this.summary(place, account), review }));
  }

  homeFeed(cursor?: string, limit = DEFAULT_PAGE): DataPage<HomeFeedItem> {
    const account = this.account();
    // Posts of profiles I follow, as in the feed's review rule (policy: 홈 피드).
    const following = new Set(account.followingIds);
    const items: HomeFeedItem[] = [
      ...this.feedReviews().map((entry): HomeFeedItem => ({ kind: "review", ...entry })),
      ...this.visiblePosts(account).filter((post) => following.has(post.author.id)).map((post): HomeFeedItem => ({ kind: "post", post })),
    ];
    return this.page(items.sort(compareFeedItems), cursor, limit);
  }

  placePosts(placeId: string, cursor?: string, limit = DEFAULT_PAGE): DataPage<Post> {
    const account = this.account();
    if (!places.some(({ id }) => id === placeId))
      throw new DataError("NOT_FOUND", "장소를 찾을 수 없어요.", "notFound");
    return this.page(this.visiblePosts(account).filter((post) => post.place.id === placeId), cursor, limit);
  }

  /**
   * Writes a post once per attempt key: the same attempt sent again gets the
   * post it made (`created: false`).
   */
  createPost({ placeId, text, photoIds, attemptKey }: NewPost): { post: Post; created: boolean } {
    const account = this.account();
    const place = places.find(({ id }) => id === placeId);
    if (!place) throw new DataError("NOT_FOUND", "게시글을 남길 장소를 찾을 수 없어요.", "notFound");
    const body = normalizeText(text ?? "");
    const keyId = `${account.profile.id}:${attemptKey}`;
    const now = this.now();
    const earlier = this.db.postKeys?.[keyId];
    if (earlier && Date.parse(earlier.createdAt) > now - POST_KEY_HOURS * 3_600_000) {
      if (earlier.placeId !== placeId || earlier.text !== body || earlier.photoIds.join() !== (photoIds ?? []).join())
        throw new DataError("IDEMPOTENCY_KEY_CONFLICT", "작성 중인 글이 바뀌었어요. 다시 올려 주세요.", "conflict");
      const post = this.db.posts.find(({ id }) => id === earlier.postId);
      if (!post) throw new DataError("IDEMPOTENCY_RESULT_GONE", "이미 올린 글이 삭제됐어요.", "conflict");
      return { post: postSummary(post, account.profile, place), created: false };
    }
    if (textLength(body) > MAX_POST_TEXT) throw tooLong("게시글은", MAX_POST_TEXT);
    const photos = this.attachedPhotos(account, photoIds ?? [], MAX_POST_PHOTOS).map((id) => this.legacyRef(id));
    if (!body && !photos.length)
      throw new DataError("POST_EMPTY", "글이나 사진을 추가해 주세요.", "invalid");
    const post: StoredPost = {
      id: `post-${crypto.randomUUID()}`,
      profileId: account.profile.id,
      placeId,
      text: body,
      photos,
      createdAt: new Date(now).toISOString(),
    };
    this.db.posts = [post, ...this.db.posts];
    this.db.postKeys = { ...this.db.postKeys, [keyId]: { placeId, text: body, photoIds: photos.map(({ id }) => id), postId: post.id, createdAt: post.createdAt } };
    this.persist();
    return { post: postSummary(post, account.profile, place), created: true };
  }

  getPost(postId: string): Post {
    const post = this.visiblePosts(this.account()).find(({ id }) => id === postId);
    if (!post) throw new DataError("NOT_FOUND", "게시글을 찾을 수 없어요.", "notFound");
    return post;
  }

  updatePost(postId: string, change: PostChange): Post {
    const account = this.account();
    const index = this.myPostIndex(postId);
    const current = this.db.posts[index];
    if ("placeId" in change)
      throw new DataError("VALIDATION_FAILED", "게시글의 장소는 바꿀 수 없어요.", "invalid");
    const text = change.text === undefined ? current.text : normalizeText(change.text);
    if (textLength(text) > MAX_POST_TEXT) throw tooLong("게시글은", MAX_POST_TEXT);
    let photos: MediaRef[] = current.photos;
    if (change.photoIds !== undefined) {
      const ids = change.photoIds;
      if (!Array.isArray(ids) || ids.length > MAX_POST_PHOTOS || new Set(ids).size !== ids.length)
        throw new DataError("VALIDATION_FAILED", `사진은 중복 없이 최대 ${MAX_POST_PHOTOS}장까지 첨부할 수 있어요.`, "invalid");
      // Photos already on the post stay attachable; new ones must be mine.
      const kept = new Map(current.photos.map((photo) => [photo.id, photo]));
      const added = this.attachedPhotos(account, ids.filter((id) => !kept.has(id)), MAX_POST_PHOTOS);
      photos = ids.map((id) => kept.get(id) ?? this.legacyRef(added.find((photo) => photo === id)!));
    }
    if (!text && !photos.length)
      throw new DataError("POST_EMPTY", "글이나 사진을 남겨 주세요.", "invalid");
    const place = places.find(({ id }) => id === current.placeId);
    if (!place) throw new DataError("NOT_FOUND", "게시글을 찾을 수 없어요.", "notFound");
    const changed = text !== current.text || photos.map(({ id }) => id).join() !== current.photos.map(({ id }) => id).join();
    if (!changed) return postSummary(current, account.profile, place);
    const next: StoredPost = {
      ...current, text, photos, updatedAt: new Date(this.now()).toISOString(), version: (current.version ?? 1) + 1,
    };
    this.db.posts = this.db.posts.map((post, at) => at === index ? next : post);
    this.persist();
    return postSummary(next, account.profile, place);
  }

  deletePost(postId: string) {
    const index = this.myPostIndex(postId);
    this.db.posts = this.db.posts.filter((_, at) => at !== index);
    this.persist();
  }

  /** Where my post is in db.posts; a post I can't see is missing, someone else's is not mine. */
  private myPostIndex(postId: string) {
    const account = this.account();
    const index = this.db.posts.findIndex(({ id }) => id === postId);
    const mine = index >= 0 && this.db.posts[index].profileId === account.profile.id;
    if (mine) return index;
    if (!this.visiblePosts(account).some(({ id }) => id === postId))
      throw new DataError("NOT_FOUND", "게시글을 찾을 수 없어요.", "notFound");
    throw new DataError("FORBIDDEN", "내 게시글만 고치거나 지울 수 있어요.", "forbidden");
  }
}

type HomeFeedItem = { kind: "review"; place: Api.PlaceSummary; review: Api.RepresentativeReview } | { kind: "post"; post: Post };

const feedTime = (item: HomeFeedItem) => Date.parse(item.kind === "review" ? item.review.updatedAt : item.post.createdAt);
const feedId = (item: HomeFeedItem) => (item.kind === "review" ? item.review.id : item.post.id);

/**
 * Home feed order (policy: 홈 피드): newest first — posts by creation,
 * reviews by their last content change; on a tie posts first; within a
 * kind, the higher id first.
 */
function compareFeedItems(a: HomeFeedItem, b: HomeFeedItem) {
  return feedTime(b) - feedTime(a) ||
    Number(b.kind === "post") - Number(a.kind === "post") ||
    feedId(b).localeCompare(feedId(a));
}
