import { api, ok } from "../api/client";
import { toFeedItem } from "../api/convert";
import { dataClient } from "./run";
import type { FeedItem, Page } from "./types";

/** The home feed (product policy: 홈 피드). Members only. */
export type FeedClient = {
  /**
   * Posts and representative reviews of the profiles I follow that I may
   * see, including ones written before I followed, in policy order, a page
   * at a time.
   */
  home(cursor?: string): Promise<Page<FeedItem>>;
};

export const feed = dataClient<FeedClient>("feed", {
  async home(cursor) {
    const page = await ok(api.GET("/feed/home", { params: { query: { cursor } } }));
    return { items: await Promise.all(page.items.map(toFeedItem)), nextCursor: page.nextCursor };
  },
});
