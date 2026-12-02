export const keys = {
  session: ["session"] as const,
  account: (accountId: string | null) => ["account", accountId] as const,
  profile: (accountId: string | null) =>
    ["account", accountId, "me-profile"] as const,
  posts: (accountId: string | null) => ["account", accountId, "posts"] as const,
  followingReviewFeed: (accountId: string | null) => ["account", accountId, "review-feed"] as const,
  records: (accountId: string | null, view: "saved" | "recorded") =>
    ["account", accountId, "records", view] as const,
  place: (accountId: string | null, id: string) =>
    ["account", accountId, "place", id] as const,
  person: (accountId: string | null, id: string) =>
    ["account", accountId, "person", id] as const,
  profileCards: (accountId: string | null, id: string) =>
    ["account", accountId, "profile-cards", id] as const,
  profileRecords: (accountId: string | null, id: string) =>
    ["account", accountId, "profile-record", id] as const,
};
