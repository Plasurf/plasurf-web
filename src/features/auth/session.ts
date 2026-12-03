import type { QueryClient } from "@tanstack/react-query";
import { accounts } from "@/lib/data/accounts";
import type { Session } from "@/lib/data/types";
import { keys } from "../../shared/query/keys";

export async function synchronizeSession(client: QueryClient) {
  await client.cancelQueries();
  const previous = client.getQueryData<Session>(keys.session);
  const current = await accounts.session();
  const before =
    previous?.state === "authenticated" ? previous.accountId : null;
  const after = current.state === "authenticated" ? current.accountId : null;
  if (before !== after || previous?.state !== current.state)
    client.removeQueries({
      predicate: (query) => query.queryKey[0] === "account",
    });
  client.setQueryData(keys.session, current);
  return current;
}
