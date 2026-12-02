import styles from "@/shared/ui/primitives.module.css";
import Link from "next/link";
export default function NotFound() {
  return (
    <div className={`empty-state ${styles.root}`}>
      <span className="eyebrow">A LITTLE DETOUR</span>
      <h1>잠깐, 길을 벗어났네요.</h1>
      <p>찾는 화면이 없어요. 새로운 장소를 발견하러 가 볼까요?</p>
      <Link href="/" className="button">
        발견하기로 돌아가기
      </Link>
    </div>
  );
}
