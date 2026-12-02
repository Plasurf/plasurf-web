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
  client.setQueryData(keys.person(accountId, person.profile.id), person);
  await client.invalidateQueries({
    predicate: (query) =>
      query.queryKey[0] === "account" &&
      query.queryKey[1] === accountId &&
      ["me-profile", "feed", "following-records", "savers", "explore", "connections"].includes(
        String(query.queryKey[2]),
      ),
  });
}
