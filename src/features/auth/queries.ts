"use client";
import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { api } from "../../lib/api/client";
import { keys } from "../../shared/query/keys";

export const sessionOptions = () =>
  queryOptions({ queryKey: keys.session, queryFn: api.session });
export function useSession() {
  return useQuery(sessionOptions());
}
export function useAccountId() {
  const { data } = useSession();
  return data?.state === "authenticated" ? data.accountId : null;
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
    queryKey: [
      ...keys.account(null),
      "signup-context",
      session?.state === "signupRequired" ? session.expiresAt : null,
    ],
    queryFn: api.signupContext,
    enabled: enabled && session?.state === "signupRequired",
  });
}
export function useVerifyEmail() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ email, code }: { email: string; code: string }) =>
      api.verifyEmail(email, code),
    onSuccess: () =>
      client.invalidateQueries({
        queryKey: [...keys.account(null), "signup-context"],
      }),
  });
}
