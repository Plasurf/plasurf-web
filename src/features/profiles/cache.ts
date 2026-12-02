import type { QueryClient } from "@tanstack/react-query";
import type { Schema } from "../../lib/api/types";
import { keys } from "../../shared/query/keys";
import { isCurrentAccount } from "../../shared/query/account";

export async function updateFollowCache(
  client: QueryClient,
  accountId: string | null,
  person: Schema["OtherProfile"],
) {
  if (!isCurrentAccount(client, accountId)) return;
  const profileId = person.profile.id;
  client.setQueryData(keys.person(accountId, profileId), person);
  await Promise.all([
    client.invalidateQueries({
      predicate: (query) =>
        query.queryKey[0] === "account" &&
        query.queryKey[1] === accountId &&
        ["me-profile", "review-feed", "posts", "following-records", "savers", "explore", "connections"].includes(
          String(query.queryKey[2]),
        ),
    }),
    // Follow changes can revoke access to a private profile's place records.
    client.resetQueries({ queryKey: keys.profileCards(accountId, profileId) }),
    client.resetQueries({ queryKey: keys.profileRecords(accountId, profileId) }),
  ]);
}
