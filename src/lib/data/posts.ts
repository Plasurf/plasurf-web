import { api, ok } from "../api/client";
import { toPost } from "../api/convert";
import { DataError } from "./errors";
import { dataClient } from "./run";
import type { NewPost, Page, Post, PostChange } from "./types";

/** Limits in code points (see text.ts). */
export const MAX_POST_TEXT = 2000;
export const MAX_POST_PHOTOS = 10;
/** A writing attempt's key is honoured this long after the post was written. */
export const POST_KEY_HOURS = 24;

/** Posts (product policy: 게시글). Members only. */
export type PostsClient = {
  /** Posts I may see at a place, newest first, a page at a time. */
  atPlace(placeId: string, cursor?: string): Promise<Page<Post>>;
  /**
   * A post needs text or a photo; several posts per place are fine. Sending
   * the same attempt again (same attemptKey and content) returns the post it
   * made instead of writing another.
   */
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

/** The server is still finishing the same attempt: wait and send it again. */
const IN_PROGRESS_RETRIES = 3;
const IN_PROGRESS_WAIT_MS = 400;

export const posts = dataClient<PostsClient>("posts", {
  async atPlace(placeId, cursor) {
    const page = await ok(api.GET("/places/{placeId}/posts", { params: { path: { placeId }, query: { cursor } } }));
    return { items: await Promise.all(page.items.map(toPost)), nextCursor: page.nextCursor };
  },
  async create({ placeId, text, photoIds, attemptKey }) {
    for (let attempt = 0; ; attempt++) {
      try {
        return await toPost(await ok(api.POST("/places/{placeId}/posts", {
          params: { path: { placeId }, header: { "Idempotency-Key": attemptKey } },
          body: { text, photoIds },
        })));
      } catch (error) {
        if (!(error instanceof DataError && error.code === "IDEMPOTENCY_IN_PROGRESS") || attempt >= IN_PROGRESS_RETRIES) throw error;
        await new Promise((resolve) => setTimeout(resolve, IN_PROGRESS_WAIT_MS));
      }
    }
  },
  get: async (postId) => toPost(await ok(api.GET("/posts/{postId}", { params: { path: { postId } } }))),
  update: async (postId, change) => toPost(await ok(api.PATCH("/posts/{postId}", { params: { path: { postId } }, body: change }))),
  async delete(postId) {
    await ok(api.DELETE("/posts/{postId}", { params: { path: { postId } } }));
  },
});
