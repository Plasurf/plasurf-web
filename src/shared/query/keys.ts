import type { QueryClient } from "@tanstack/react-query";
import type { ReportTarget } from "@/lib/data/types";

/**
 * Every query key, in one place. Private data lives under
 * ["account", accountId, scope, ...]: logging out or switching accounts drops
 * the whole account, and a change refreshes the scopes it can affect.
 */
const SCOPE = {
  myProfile: "me-profile",
  records: "records",
  notifications: "notifications",
  explore: "explore",
  place: "place",
  placeOptions: "place-options",
  friendReviews: "following-records",
  savers: "savers",
  discoveryPlaces: "discovery-places",
  mapHighlights: "map-highlights",
  reviewFeed: "review-feed",
  posts: "posts",
  person: "person",
  profileSearch: "profile-search",
  connections: "connections",
  suggestedProfiles: "suggested-profiles",
  profileCards: "profile-cards",
  profileRecord: "profile-record",
  relationship: "relationship",
  closeFriends: "close-friends",
  blocked: "blocked",
  reportSnapshot: "report-snapshot",
  signupContext: "signup-context",
} as const;

export type Scope = (typeof SCOPE)[keyof typeof SCOPE];

const account = (accountId: string | null) => ["account", accountId] as const;
const scoped = <T extends unknown[]>(accountId: string | null, scope: Scope, ...rest: T) =>
  [...account(accountId), scope, ...rest] as const;

export const keys = {
  session: ["session"] as const,
  /** Public and fixed per version: not under an account. */
  consentDocument: (code: string, version: string) => ["consent-document", code, version] as const,
  account,

  // Mine
  myProfile: (a: string | null) => scoped(a, SCOPE.myProfile),
  /** My account: registered email and sign-in methods. */
  myAccount: (a: string | null) => scoped(a, SCOPE.myProfile, "account"),
  /** My account's current-location consent (every profile of the account shares it). */
  locationConsent: (a: string | null) => scoped(a, SCOPE.myProfile, "location-consent"),
  /** My account's profiles (switcher, profile management). */
  myProfiles: (a: string | null) => scoped(a, SCOPE.myProfile, "profiles"),
  records: (a: string | null, view: "saved" | "recorded") => scoped(a, SCOPE.records, view),
  /** My record of one place (GET /me/place-records/{placeId}). */
  myPlaceRecord: (a: string | null, placeId: string) => scoped(a, SCOPE.records, "place", placeId),
  notifications: (a: string | null) => scoped(a, SCOPE.notifications),

  // Places
  placeSearch: (a: string | null, query: string) => scoped(a, SCOPE.explore, "search", query),
  placeArea: (a: string | null, query: string, area: unknown) => scoped(a, SCOPE.explore, "area", query, area),
  placesInCategory: (a: string | null, code: string) => scoped(a, SCOPE.explore, "category", code),
  place: (a: string | null, id: string) => scoped(a, SCOPE.place, id),
  placeOptions: (a: string | null) => scoped(a, SCOPE.placeOptions),
  friendReviews: (a: string | null, placeId: string) => scoped(a, SCOPE.friendReviews, placeId),
  /** One representative review by id (a NEW pin's). */
  reviewById: (a: string | null, reviewId: string) => scoped(a, SCOPE.friendReviews, "review", reviewId),
  savers: (a: string | null, placeId: string) => scoped(a, SCOPE.savers, placeId),
  discoveryPlaces: (a: string | null) => scoped(a, SCOPE.discoveryPlaces),
  mapHighlights: (a: string | null, bounds?: unknown) => scoped(a, SCOPE.mapHighlights, bounds),
  /** Public and the same for everyone: not under an account. */

  // Feed and posts
  reviewFeed: (a: string | null) => scoped(a, SCOPE.reviewFeed),
  homeFeed: (a: string | null) => scoped(a, SCOPE.reviewFeed, "home"),
  posts: (a: string | null) => scoped(a, SCOPE.posts),
  placePosts: (a: string | null, placeId: string) => scoped(a, SCOPE.posts, placeId),
  post: (a: string | null, postId: string) => scoped(a, SCOPE.posts, "post", postId),

  // People
  person: (a: string | null, id: string) => scoped(a, SCOPE.person, id),
  profileSearch: (a: string | null, query: string) => scoped(a, SCOPE.profileSearch, query),
  connections: (a: string | null, id: string, direction: "followers" | "following") =>
    scoped(a, SCOPE.connections, id, direction),
  suggestedProfiles: (a: string | null) => scoped(a, SCOPE.suggestedProfiles),
  profileCards: (a: string | null, id: string) => scoped(a, SCOPE.profileCards, id),
  profileRecords: (a: string | null, id: string) => scoped(a, SCOPE.profileRecord, id),
  profileRecord: (a: string | null, id: string, placeId: string) => scoped(a, SCOPE.profileRecord, id, placeId),
  relationship: (a: string | null, profileId: string) => scoped(a, SCOPE.relationship, profileId),
  closeFriends: (a: string | null) => scoped(a, SCOPE.closeFriends),
  blocked: (a: string | null) => scoped(a, SCOPE.blocked),
  reportSnapshot: (a: string | null, target: ReportTarget) => scoped(a, SCOPE.reportSnapshot, target),

  // Signing up (no account yet)
  signupContext: (expiresAt: string | null) => scoped(null, SCOPE.signupContext, expiresAt),
  signupContexts: () => scoped(null, SCOPE.signupContext),
};

/** Scopes to refresh after each kind of change. */
export const AFFECTED_BY = {
  /** Saving, a memo, a visit status, visibility or my review. */
  myRecord: [
    SCOPE.records, SCOPE.explore, SCOPE.profileCards, SCOPE.reviewFeed, SCOPE.discoveryPlaces, SCOPE.mapHighlights,
  ],
  /** Follows, requests, close friends and blocks change what I may see. */
  relationship: [
    SCOPE.myProfile, SCOPE.person, SCOPE.relationship, SCOPE.connections, SCOPE.notifications, SCOPE.closeFriends,
    SCOPE.blocked, SCOPE.reviewFeed, SCOPE.posts, SCOPE.friendReviews, SCOPE.savers, SCOPE.explore,
    SCOPE.profileSearch, SCOPE.suggestedProfiles, SCOPE.profileCards, SCOPE.profileRecord, SCOPE.mapHighlights,
  ],
  /**
   * My profile's name, photo or visibility: it shows on my lists, as the author
   * of my posts and reviews, and turning public approves waiting requests.
   */
  myProfile: [
    SCOPE.myProfile, SCOPE.notifications, SCOPE.connections, SCOPE.reviewFeed, SCOPE.posts, SCOPE.person,
    SCOPE.profileCards, SCOPE.friendReviews, SCOPE.profileSearch,
  ],
  /** Content that can be reported, reloaded to show its latest version. */
  reportableContent: [
    SCOPE.reviewFeed, SCOPE.posts, SCOPE.person, SCOPE.profileCards, SCOPE.profileRecord, SCOPE.friendReviews,
  ],
} satisfies Record<string, readonly Scope[]>;

/** Refresh the given scopes of one account. */
export function refreshScopes(client: QueryClient, accountId: string | null, scopes: readonly Scope[]) {
  return client.invalidateQueries({
    predicate: ({ queryKey }) =>
      queryKey[0] === "account" && queryKey[1] === accountId && (scopes as readonly unknown[]).includes(queryKey[2]),
  });
}

/** Every account's private data (logout, session change). */
export const isAccountQuery = ({ queryKey }: { queryKey: readonly unknown[] }) => queryKey[0] === "account";

/** Private data of any account other than this one. */
export const isOtherAccountQuery = (accountId: string | null) => ({ queryKey }: { queryKey: readonly unknown[] }) =>
  queryKey[0] === "account" && queryKey[1] !== accountId;
