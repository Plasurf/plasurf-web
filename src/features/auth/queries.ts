"use client";
import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { accounts } from "@/lib/data/accounts";
import { keys } from "../../shared/query/keys";
import { sessionScope } from "../../shared/query/account";

export const sessionOptions = () =>
  queryOptions({ queryKey: keys.session, queryFn: accounts.session });
export function useSession() {
  return useQuery(sessionOptions());
}
export function useAccountId() {
  const { data } = useSession();
  return sessionScope(data);
}
/**
 * Public data (places) can load for guests too, once the session is known.
 * The account id stays in the query key: null for a guest.
 */
export function usePublicDataReady() {
  return !!useSession().data;
}
export function useSignupContext(enabled: boolean) {
  const { data: session } = useSession();
  return useQuery({
    queryKey: keys.signupContext(session?.state === "signupRequired" ? session.expiresAt : null),
    queryFn: accounts.signupContext,
    enabled: enabled && session?.state === "signupRequired",
  });
}
export function useVerifyEmail() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ email, code }: { email: string; code: string }) =>
      accounts.verifySignupCode(email, code),
    onSuccess: () =>
      client.invalidateQueries({ queryKey: keys.signupContexts() }),
  });
}
