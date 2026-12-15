// Notices (공지사항). There is no notices API yet, so they live here and
// change with a deploy; move them to the API once plasurf-docs defines one.

export type Notice = {
  /** The URL segment: /notices/{id}. */
  id: string;
  title: string;
  /** The day it was posted (YYYY-MM-DD). */
  publishedOn: string;
  /** Markdown, rendered by shared/ui/markdown. */
  content: string;
};

/** Newest first. */
export const notices: Notice[] = [
  {
    id: "welcome",
    title: "Plasurf 공지사항을 시작해요",
    publishedOn: "2026-12-15",
    content: [
      "Plasurf의 새 소식을 이곳에서 알려 드려요.",
      "",
      "- 새로 생긴 기능과 바뀐 점",
      "- 서비스 점검 일정",
      "- 약관과 정책 변경",
    ].join("\n"),
  },
];

export function findNotice(id: string): Notice | undefined {
  return notices.find((notice) => notice.id === id);
}

/** "2026년 12월 15일" */
export function formatNoticeDate(day: string) {
  const [year, month, date] = day.split("-").map(Number);
  return `${year}년 ${month}월 ${date}일`;
}
