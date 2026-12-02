import Link from "next/link";
import { GalleryVertical, Map } from "lucide-react";
import styles from "./home.module.css";

export function HomeNavigation({ active }: { active: "map" | "feed" }) {
  return (
    <nav className={styles.navigation} aria-label="홈 보기">
      <Link href="/" aria-current={active === "feed" ? "page" : undefined}>
        <GalleryVertical size={17} aria-hidden="true" />
        피드
      </Link>
      <Link href="/?view=map" aria-current={active === "map" ? "page" : undefined}>
        <Map size={17} aria-hidden="true" />
        지도
      </Link>
    </nav>
  );
}
