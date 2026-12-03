import { EyeOff } from "lucide-react";
import styles from "./restriction.module.css";

/**
 * Shown only to the author: a profile or review under a visibility
 * restriction stays visible to them, with its status (policy: 노출 제한).
 */
export function RestrictedBadge() {
  return (
    <span className={styles.badge} title="다른 회원에게 보이지 않아요">
      <EyeOff size={11} aria-hidden="true" />
      노출 제한
    </span>
  );
}

const NOTE = {
  review: "운영 정책에 따라 이 리뷰는 다른 회원에게 보이지 않아요. 나에게만 보이고, 수정해도 제한은 유지돼요.",
  profile: "운영 정책에 따라 내 프로필이 다른 회원에게 보이지 않아요. 프로필과 게시글·리뷰·저장 표시가 모두 숨겨지고, 나에게만 보여요.",
};

export function RestrictionNote({ target }: { target: keyof typeof NOTE }) {
  return (
    <p className={styles.note} role="status">
      <EyeOff size={14} aria-hidden="true" />
      <span>{NOTE[target]}</span>
    </p>
  );
}
