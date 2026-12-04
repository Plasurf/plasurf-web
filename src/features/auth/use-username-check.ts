"use client";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { accounts } from "@/lib/data/accounts";
import { normalizeUsername, usernameProblem } from "@/lib/data/username";

/** Wait this long after typing stops before asking. */
const DEBOUNCE_MS = 400;

/**
 * Whether a username can be used, asked of the API while typing (members and
 * sign-ups). Format problems are answered locally; the name isn't held.
 * `unchanged` (the member's current name) needs no check.
 */
export function useUsernameCheck(input: string, { unchanged = false } = {}) {
  const name = normalizeUsername(input);
  const [settled, setSettled] = useState(name);
  useEffect(() => {
    const timer = window.setTimeout(() => setSettled(name), DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [name]);
  const checkable = !!name && !unchanged && !usernameProblem(name);
  const query = useQuery({
    queryKey: ["username-check", settled],
    queryFn: () => accounts.checkUsername(settled),
    enabled: checkable && settled === name,
    staleTime: 10_000,
  });
  const status: "idle" | "checking" | "available" | "taken" =
    !checkable ? "idle" : settled !== name || query.isPending ? "checking" : query.data?.available ? "available" : "taken";
  return { status, error: query.error?.message ?? "" };
}
