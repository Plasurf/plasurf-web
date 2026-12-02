"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown, UserRoundMinus, UserRoundPlus } from "lucide-react";
import styles from "./profile-follow-button.module.css";

export function ProfileFollowButton({
  username,
  following,
  busy,
  loading = false,
  onToggleFollow,
}: {
  username: string;
  following: boolean;
  busy: boolean;
  loading?: boolean;
  onToggleFollow: () => void;
}) {
  const [open, setOpen] = useState(false);
  const control = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  const menuOpen = following && open && !busy && !loading;
  const Icon = following ? ChevronDown : UserRoundPlus;
  const label = following ? "팔로잉" : "팔로우";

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

  function closeMenu() {
    trigger.current?.focus();
    setOpen(false);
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
        closeMenu();
      }}
    >
      <button
        ref={trigger}
        type="button"
        className={`button ${styles.button}${following ? ` secondary ${styles.following}` : ""}`}
        onClick={() => {
          if (busy || loading) return;
          if (following) setOpen((previous) => !previous);
          else onToggleFollow();
        }}
        disabled={loading}
        aria-disabled={busy || undefined}
        aria-busy={busy || loading}
        aria-label={`${username} ${label}`}
        aria-expanded={following ? menuOpen : undefined}
        aria-controls={following ? menuId : undefined}
      >
        <span>{busy ? "처리 중…" : loading ? "불러오는 중…" : label}</span>
        {!loading && <Icon size={following ? 14 : 16} aria-hidden="true" />}
      </button>
      {following && (
        <div id={menuId} className={styles.menu} hidden={!menuOpen}>
          <button
            type="button"
            className={styles.menuAction}
            onClick={() => {
              closeMenu();
              onToggleFollow();
            }}
          >
            <span>팔로우 해제</span>
            <UserRoundMinus size={16} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
