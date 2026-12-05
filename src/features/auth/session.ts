import type { QueryClient } from "@tanstack/react-query";
import { accounts } from "@/lib/data/accounts";
import type { Session } from "@/lib/data/types";
import { isAccountQuery, keys } from "@/shared/query/keys";
import { sessionScope } from "@/shared/query/account";

export async function synchronizeSession(client: QueryClient) {
  await client.cancelQueries();
  const previous = client.getQueryData<Session>(keys.session);
  const current = await accounts.session();
  const before = sessionScope(previous);
  const after = sessionScope(current);
  if (before !== after || previous?.state !== current.state)
    client.removeQueries({
      predicate: isAccountQuery,
    });
  client.setQueryData(keys.session, current);
  return current;
}
