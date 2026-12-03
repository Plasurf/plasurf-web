import type { BusinessStatus } from "@/lib/data/types";
import styles from "./business-status.module.css";

export const BUSINESS_STATUS_LABEL: Record<BusinessStatus, string> = {
  operating: "영업 중",
  suspended: "휴업",
  closed: "폐업",
};

/**
 * 휴업 / 폐업 next to a place name. Operating places show nothing: it is the
 * default state, not a promise that the place is open right now (policy).
 */
export function BusinessStatusBadge({ status, onPhoto = false }: { status: BusinessStatus; onPhoto?: boolean }) {
  if (status === "operating") return null;
  return (
    <span className={`${styles.badge} ${styles[status]} ${onPhoto ? styles.onPhoto : ""}`}>
      {BUSINESS_STATUS_LABEL[status]}
    </span>
  );
}
