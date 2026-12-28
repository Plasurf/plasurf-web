import Link from "next/link";
import { formatNoticeDate } from "@/features/notices/notices";
import { routes } from "@/shared/routes";
import { Markdown } from "@/shared/ui/markdown";
import type { PrivacyVersion } from "../policy";
import styles from "./privacy-policy.module.css";

type Props =
  /** /privacy: the version in effect today, with earlier and announced ones. */
  | { kind: "current"; version: PrivacyVersion; versions: PrivacyVersion[]; today: string }
  /** /privacy/{date}: one version as published, the same whatever the day. */
  | { kind: "version"; version: PrivacyVersion; versions: PrivacyVersion[] };

/** One version of the 개인정보 처리방침 with its effective date, and links to the others. */
export function PrivacyPolicy(props: Props) {
  const { version, versions } = props;
  const others = versions.filter(({ effectiveOn }) => effectiveOn !== version.effectiveOn);
  const label = (effectiveOn: string) =>
    props.kind === "current" ? (effectiveOn > props.today ? "시행 예정" : "시행 (이전 버전)") : "시행";
  return (
    <article className={styles.page} aria-labelledby="privacy-title">
      <header className={styles.header}>
        <h1 id="privacy-title">개인정보 처리방침</h1>
        <p>
          <time dateTime={version.effectiveOn}>{formatNoticeDate(version.effectiveOn)}</time> 시행
        </p>
        {props.kind === "version" && (
          <p className={styles.notice}>
            시행일별 원문이에요. 지금 시행 중인 처리방침은 <Link href={routes.privacy()}>현재 처리방침</Link>에서 확인해 주세요.
          </p>
        )}
      </header>
      {version.placeholder && (
        <p className={styles.placeholder} role="note">작성 중인 자리표시 문서예요. 검토한 원문으로 바꾼 뒤 공개해요.</p>
      )}
      <Markdown text={version.content} />
      {others.length > 0 && (
        <nav className={styles.versions} aria-labelledby="privacy-versions">
          <h2 id="privacy-versions">다른 버전</h2>
          <ul>
            {others.map(({ effectiveOn }) => (
              <li key={effectiveOn}>
                <Link href={routes.privacy(effectiveOn)}>
                  {formatNoticeDate(effectiveOn)} {label(effectiveOn)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </article>
  );
}
