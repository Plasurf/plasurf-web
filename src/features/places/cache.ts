import type { QueryClient } from "@tanstack/react-query";
import type { PlaceDetail, PlaceRecord } from "../../lib/data/types";
import { keys } from "../../shared/query/keys";
import { isCurrentAccount } from "../../shared/query/account";

export async function updateRecordCache(
  client: QueryClient,
  accountId: string | null,
  id: string,
  record: PlaceRecord,
) {
  if (!isCurrentAccount(client, accountId)) return;
  client.setQueryData<PlaceDetail>(
    keys.place(accountId, id),
    (detail) =>
      detail && {
        ...detail,
        myRecord: record,
        savedMemberCount: detail.savedMemberCount === null ? null
          : detail.savedMemberCount + Number(record.saved) - Number(!!detail.myRecord?.saved),
      },
  );
  await client.invalidateQueries({
    predicate: (query) =>
      query.queryKey[0] === "account" &&
      query.queryKey[1] === accountId &&
      (["records", "explore", "profile-cards", "review-feed"].includes(
        String(query.queryKey[2]),
      ) ||
        (query.queryKey[2] === "place" && query.queryKey[3] === id)),
  });
}
