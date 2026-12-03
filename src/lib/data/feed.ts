import { mockClient } from "./mock";
import type { FeedItem, ReviewEntry } from "./types";

/** The home feed (product policy: 홈 피드). Members only. */
export type FeedClient = {
  /**
   * Posts and representative reviews of the profiles I follow that I may
   * see, including ones written before I followed, in policy order.
   */
  home(): Promise<FeedItem[]>;
  /** Just the reviews, newest change first (the home map's NEW and pins). */
  reviews(): Promise<ReviewEntry[]>;
};

export const feed = mockClient<FeedClient>("feed", {
  home: (store) => store.homeFeed(),
  reviews: (store) => store.feedReviews(),
});
