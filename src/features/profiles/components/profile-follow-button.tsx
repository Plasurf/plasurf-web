"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown, Star, UserRoundMinus, UserRoundPlus, UserRoundX } from "lucide-react";
import styles from "./profile-follow-button.module.css";

// 팔로우 → (공개) 팔로잉 | (비공개) 요청됨. Following opens a menu with the
// close friend toggle and unfollow; a pending request can be cancelled.
export function ProfileFollowButton({
  username,
  following,
  requested = false,
  closeFriend = false,
  busy,
  loading = false,
  onToggleFollow,
  onCancelRequest,
  onToggleCloseFriend,
}: {
  username: string;
  following: boolean;
  requested?: boolean;
  closeFriend?: boolean;
  busy: boolean;
  loading?: boolean;
  onToggleFollow: () => void;
  onCancelRequest?: () => void;
  onToggleCloseFriend?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const control = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  const hasMenu = following || (requested && !!onCancelRequest);
  const menuOpen = hasMenu && open && !busy && !loading;
  const Icon = hasMenu ? ChevronDown : UserRoundPlus;
  const label = following ? "팔로잉" : requested ? "요청됨" : "팔로우";

  useEffect(() => {
    if (!menuOpen) return;
    function closeOnOutsidePress(event: PointerEvent) {
      if (event.target instanceof Node && !control.current?.contains(event.target)) {
        setOpen(false);
      }
    }
    document.addEventListener("pointerdown", closeOnOutsidePress);
    return () => document.removeEventListener("pointerdown", closeOnOutsidePress);
  }, [menuOpen]);

  function run(action: () => void) {
    trigger.current?.focus();
    setOpen(false);
    action();
  }

  return (
    <div
      ref={control}
      className={styles.control}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !menuOpen) return;
        event.preventDefault();
        event.stopPropagation();
        trigger.current?.focus();
        setOpen(false);
      }}
    >
      <button
        ref={trigger}
        type="button"
        className={`button ${styles.button}${hasMenu ? ` secondary ${styles.following}` : ""}`}
        onClick={() => {
          if (busy || loading) return;
          if (hasMenu) setOpen((previous) => !previous);
          else onToggleFollow();
        }}
        disabled={loading}
        aria-disabled={busy || undefined}
        aria-busy={busy || loading}
        aria-label={`${username} ${label}`}
        aria-expanded={hasMenu ? menuOpen : undefined}
        aria-controls={hasMenu ? menuId : undefined}
      >
        {closeFriend && following && <Star size={13} className={styles.closeFriend} fill="currentColor" aria-label="친한 친구" />}
        <span>{busy ? "처리 중…" : loading ? "불러오는 중…" : label}</span>
        {!loading && <Icon size={hasMenu ? 14 : 16} aria-hidden="true" />}
      </button>
      {hasMenu && (
        <div id={menuId} className={styles.menu} hidden={!menuOpen}>
          {following && onToggleCloseFriend && (
            <button type="button" className={styles.menuAction} onClick={() => run(onToggleCloseFriend)}>
              <span>{closeFriend ? "친한 친구에서 빼기" : "친한 친구로 지정"}</span>
              <Star size={16} aria-hidden="true" fill={closeFriend ? "currentColor" : "none"} />
            </button>
          )}
          {following ? (
            <button type="button" className={styles.menuAction} onClick={() => run(onToggleFollow)}>
              <span>팔로우 해제</span>
              <UserRoundMinus size={16} aria-hidden="true" />
            </button>
          ) : onCancelRequest && (
            <button type="button" className={styles.menuAction} onClick={() => run(onCancelRequest)}>
              <span>요청 취소</span>
              <UserRoundX size={16} aria-hidden="true" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
