import type { InfiniteData, QueryClient } from "@tanstack/react-query";
import type { FeedItem, Page, PlaceDetail, PlaceRecord } from "../../lib/data/types";
import { AFFECTED_BY, keys, refreshScopes } from "../../shared/query/keys";
import { isCurrentAccount } from "../../shared/query/account";

export async function updateRecordCache(
  client: QueryClient,
  accountId: string | null,
  id: string,
  record: PlaceRecord,
) {
  if (!isCurrentAccount(client, accountId)) return;
  client.setQueryData(keys.myPlaceRecord(accountId, id), record);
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
  // Review cards show the place's viewer state (viewer.visitStatus, savedByMe): show the new one now.
  client.setQueriesData<InfiniteData<Page<FeedItem>>>({ queryKey: keys.reviewFeed(accountId) }, (data) =>
    data && {
      ...data,
      pages: data.pages.map((page) => ({
        ...page,
        items: page.items.map((item) =>
          item.kind === "review" && item.entry.place.id === id
            ? { ...item, entry: { ...item.entry, place: { ...item.entry.place, visitStatus: record.visitStatus, savedByMe: record.saved } } }
            : item),
      })),
    });
  await Promise.all([
    refreshScopes(client, accountId, AFFECTED_BY.myRecord),
    client.invalidateQueries({ queryKey: keys.place(accountId, id) }),
  ]);
}
