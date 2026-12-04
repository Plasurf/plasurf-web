import { mockClient } from "./mock";
import type { NewPost, Post, PostChange } from "./types";

/** Limits in code points (see text.ts). */
export const MAX_POST_TEXT = 2000;
export const MAX_POST_PHOTOS = 10;

/** Posts (product policy: 게시글). Members only. */
export type PostsClient = {
  /** Posts I may see at a place, newest first. */
  atPlace(placeId: string): Promise<Post[]>;
  /** A post needs text or a photo; several posts per place are fine. */
  create(post: NewPost): Promise<Post>;
  /** One post I may see (for editing, my own). */
  get(postId: string): Promise<Post>;
  /**
   * My post's new text or photos; the place can't change. An edit that
   * leaves neither fails with POST_EMPTY and the post stays as it was.
   */
  update(postId: string, change: PostChange): Promise<Post>;
  /** Delete my post. */
  delete(postId: string): Promise<void>;
};

export const posts = mockClient<PostsClient>("posts", {
  atPlace: (store, placeId) => store.placePosts(placeId),
  create: (store, post) => store.createPost(post),
  get: (store, postId) => store.getPost(postId),
  update: (store, postId, change) => store.updatePost(postId, change),
  delete: (store, postId) => store.deletePost(postId),
});
