"use client";
import { Bell, PenLine, Search } from "lucide-react";
import { UnreadBadge } from "@/features/notifications/components/notification-item";

/** Search, create and notifications: the sidebar's and the mobile top bar's tools. */
export function ShellTools({
  searchOpen,
  creating,
  notificationsOpen,
  unreadCount,
  onSearch,
  onCreate,
  onNotifications,
}: {
  searchOpen: boolean;
  creating: boolean;
  notificationsOpen: boolean;
  unreadCount: number;
  onSearch: () => void;
  onCreate: () => void;
  onNotifications: () => void;
}) {
  return (
    <div className="shell-tools" role="group" aria-label="빠른 도구">
      <button
        type="button"
        className="icon-button"
        aria-label="검색"
        title="검색"
        aria-haspopup="dialog"
        aria-expanded={searchOpen}
        onClick={onSearch}
      >
        <Search size={23} strokeWidth={1.7} />
      </button>
      <button
        type="button"
        className="icon-button"
        aria-label="새로 만들기"
        title="새로 만들기"
        aria-haspopup="dialog"
        aria-expanded={creating}
        onClick={onCreate}
      >
        <PenLine size={23} strokeWidth={1.7} />
      </button>
      <button
        type="button"
        className="icon-button"
        aria-label={unreadCount ? `알림, 읽지 않은 알림 ${unreadCount}개` : "알림"}
        title="알림"
        aria-haspopup="dialog"
        aria-expanded={notificationsOpen}
        onClick={onNotifications}
        style={{ position: "relative" }}
      >
        <Bell size={23} strokeWidth={1.7} />
        <UnreadBadge count={unreadCount} />
      </button>
    </div>
  );
}
