import { notFound } from "next/navigation";
import { NoticeDetail } from "@/features/notices/components/notices";
import { findNotice, notices } from "@/features/notices/notices";

// Notices are fixed at build time; other IDs are 404.
export const dynamicParams = false;

export function generateStaticParams() {
  return notices.map(({ id }) => ({ noticeId: id }));
}

export default async function NoticePage({ params }: { params: Promise<{ noticeId: string }> }) {
  const notice = findNotice(decodeURIComponent((await params).noticeId));
  if (!notice) notFound();
  return <NoticeDetail notice={notice} />;
}
