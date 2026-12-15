import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { EmptyState } from "@/shared/ui/components";
import { Markdown } from "@/shared/ui/markdown";
import { formatNoticeDate, type Notice } from "../notices";
import styles from "./notices.module.css";

/** 공지사항: titles and dates, newest first. */
export function NoticeList({ notices }: { notices: Notice[] }) {
  return (
    <div className={styles.page}>
      <div className="page-title">
        <h1>공지사항</h1>
      </div>
      {notices.length ? (
        <ul className={styles.list}>
          {notices.map((notice) => (
            <li key={notice.id}>
              <Link href={`/notices/${notice.id}`}>
                <span className={styles.title}>{notice.title}</span>
                <time className={styles.date} dateTime={notice.publishedOn}>{formatNoticeDate(notice.publishedOn)}</time>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState title="아직 공지사항이 없어요" description="새 소식이 생기면 이곳에 알려 드릴게요." />
      )}
    </div>
  );
}

/** One notice. */
export function NoticeDetail({ notice }: { notice: Notice }) {
  return (
    <article className={styles.page} aria-labelledby="notice-title">
      <Link href="/notices" className={styles.back}>
        <ChevronLeft size={16} />
        공지사항
      </Link>
      <header className={styles.header}>
        <h1 id="notice-title">{notice.title}</h1>
        <p><time className={styles.date} dateTime={notice.publishedOn}>{formatNoticeDate(notice.publishedOn)}</time></p>
      </header>
      <Markdown text={notice.content} />
    </article>
  );
}
