"use client";
import styles from "@/shared/ui/primitives.module.css";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <div className={`empty-state ${styles.root}`}>
      <h1>화면을 불러오지 못했어요.</h1>
      <p>잠시 후 다시 시도해 주세요.</p>
      <button className="button" onClick={reset}>
        다시 시도
      </button>
    </div>
  );
}
