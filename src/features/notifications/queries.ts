"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { notifications } from "@/lib/data/notifications";
import type { NotificationList } from "@/lib/data/types";
import { keys } from "@/shared/query/keys";
import { useAccountId } from "../auth/queries";

const notificationsKey = (accountId: string | null) => [...keys.account(accountId), "notifications"];

/** My notifications and how many are unread (the bell's badge). */
export function useNotifications() {
  const accountId = useAccountId();
  return useQuery({
    queryKey: notificationsKey(accountId),
    queryFn: notifications.list,
    enabled: !!accountId,
  });
}

/** Opening one notification marks it read; the list updates at once. */
export function useOpenNotification() {
  const client = useQueryClient();
  const accountId = useAccountId();
  return useMutation({
    mutationFn: notifications.open,
    onMutate: (id) => {
      client.setQueryData<NotificationList>(notificationsKey(accountId), (list) => {
        if (!list) return list;
        const items = list.items.map((item) => (item.id === id ? { ...item, read: true } : item));
        return { items, unreadCount: items.filter((item) => !item.read).length };
      });
    },
    onSettled: () => client.invalidateQueries({ queryKey: notificationsKey(accountId) }),
  });
}
