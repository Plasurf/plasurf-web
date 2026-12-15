"use client";
import Link from "next/link";
import { DataError } from "@/lib/data/errors";
import { EmptyState, Loading } from "@/shared/ui/components";
import { Markdown } from "@/shared/ui/markdown";
import { useConsentDocument } from "../queries";
import styles from "./consent-document.module.css";

/** One published consent document version's text, with its loading and error states. */
export function ConsentDocumentText({ code, version }: { code: string; version: string }) {
  const query = useConsentDocument(code, version);
  if (query.isPending) return <Loading text="문서를 불러오고 있어요" />;
  if (query.error)
    return query.error instanceof DataError && query.error.kind === "notFound" ? (
      <EmptyState title="문서를 찾을 수 없어요" description="게시되지 않았거나 더 이상 볼 수 없는 버전이에요." />
    ) : (
      <EmptyState
        title="문서를 불러오지 못했어요"
        description={query.error.message}
        action={<button className="button" onClick={() => void query.refetch()}>다시 시도</button>}
      />
    );
  return <Markdown text={query.data.content} className={styles.body} />;
}

/** The documentUrl page (`/legal/{code}/{version}`): the text alone, readable without signing in. */
export function ConsentDocumentScreen({ code, version }: { code: string; version: string }) {
  const title = useConsentDocument(code, version).data?.title;
  return (
    <main className={styles.page}>
      <Link href="/" className={styles.brand}>
        <img src="/brand/logo.svg" alt="Plasurf" />
      </Link>
      <article aria-labelledby={title ? "consent-document-title" : undefined}>
        {title && (
          <header className={styles.header}>
            <h1 id="consent-document-title">{title}</h1>
            <p>{version} 버전</p>
          </header>
        )}
        <ConsentDocumentText code={code} version={version} />
      </article>
    </main>
  );
}
