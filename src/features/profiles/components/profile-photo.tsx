"use client";

import { useEffect, useRef, useState } from "react";
import { Avatar, Modal } from "@/shared/ui/components";
import styles from "./profile-photo.module.css";

export function ProfilePhoto({
  name,
  photo,
  className = "",
  summary = false,
}: {
  name: string;
  photo?: { url: string } | null;
  className?: string;
  summary?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [failedSource, setFailedSource] = useState<string>();
  const trigger = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);
  useEffect(() => {
    if (!open && wasOpen.current) trigger.current?.focus();
    wasOpen.current = open;
  }, [open]);
  const classes = `${className} ${summary ? styles.summary : ""}`;
  const avatar = <Avatar name={name} photo={photo} large />;

  if (!photo?.url) return <div className={classes}>{avatar}</div>;

  return (
    <>
      <button
        ref={trigger}
        type="button"
        className={`${classes} ${styles.trigger}`}
        aria-label={`${name} 프로필 사진 보기`}
        aria-haspopup="dialog"
        onClick={() => {
          setFailedSource(undefined);
          setOpen(true);
        }}
      >
        {avatar}
      </button>
      {open && (
        <Modal title="프로필 사진" className={styles.modal} onClose={() => setOpen(false)}>
          <div className={styles.frame}>
            {failedSource === photo.url ? (
              <p className={styles.error} role="alert">사진을 불러오지 못했어요.</p>
            ) : (
              <img
                className={styles.image}
                src={photo.url}
                alt={`${name} 프로필 사진`}
                onError={() => setFailedSource(photo.url)}
              />
            )}
          </div>
        </Modal>
      )}
    </>
  );
}
