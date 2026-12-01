export const keys = {
  session: ["session"] as const,
  account: (accountId: string | null) => ["account", accountId] as const,
  profile: (accountId: string | null) =>
    ["account", accountId, "me-profile"] as const,
  records: (accountId: string | null, view: "saved" | "recorded") =>
    ["account", accountId, "records", view] as const,
  place: (accountId: string | null, id: string) =>
    ["account", accountId, "place", id] as const,
  person: (accountId: string | null, id: string) =>
    ["account", accountId, "person", id] as const,
};
