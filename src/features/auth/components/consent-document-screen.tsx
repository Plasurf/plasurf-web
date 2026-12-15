"use client";
import { DataError } from "@/lib/data/errors";
import { EmptyState, Loading } from "@/shared/ui/components";
import { Markdown } from "@/shared/ui/markdown";
import { useConsentDocument } from "../queries";
import { AuthFrame } from "./auth-frame";
import styles from "./consent-document.module.css";

/** The text of one published consent document version, readable without signing in. */
export function ConsentDocumentScreen({ code, version }: { code: string; version: string }) {
  const query = useConsentDocument(code, version);
  const document = query.data;
  return (
    <AuthFrame>
      {query.isPending ? (
        <Loading text="문서를 불러오고 있어요" />
      ) : query.error ? (
        query.error instanceof DataError && query.error.kind === "notFound" ? (
          <EmptyState title="문서를 찾을 수 없어요" description="게시되지 않았거나 더 이상 볼 수 없는 버전이에요." />
        ) : (
          <EmptyState
            title="문서를 불러오지 못했어요"
            description={query.error.message}
            action={<button className="button" onClick={() => void query.refetch()}>다시 시도</button>}
          />
        )
      ) : document ? (
        <article className={styles.root} aria-labelledby="consent-document-title">
          <header className={styles.header}>
            <h1 id="consent-document-title">{document.title}</h1>
            <p>{document.version} 버전</p>
          </header>
          <Markdown text={document.content} className={styles.body} />
        </article>
      ) : null}
    </AuthFrame>
  );
}
