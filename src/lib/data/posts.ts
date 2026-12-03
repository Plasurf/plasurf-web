import { mockClient } from "./mock";
import type { NewPost, Post } from "./types";

/** Limits in code points (see text.ts). */
export const MAX_POST_TEXT = 2000;
export const MAX_POST_PHOTOS = 10;

/** Posts (product policy: 게시글). Members only. */
export type PostsClient = {
  /** Posts I may see at a place, newest first. */
  atPlace(placeId: string): Promise<Post[]>;
  /** A post needs text or a photo; several posts per place are fine. */
  create(post: NewPost): Promise<Post>;
};

export const posts = mockClient<PostsClient>("posts", {
  atPlace: (store, placeId) => store.placePosts(placeId),
  create: (store, post) => store.createPost(post),
});
