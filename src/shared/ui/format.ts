// Dates are shown in Korea time, whatever the viewer's device zone.
const KOREA = { timeZone: "Asia/Seoul" } as const;

/** "2026. 12. 3." */
export function formatDate(value: string) {
  return new Date(value).toLocaleDateString("ko-KR", KOREA);
}

/** "2026년 12월 3일" */
export function formatFullDate(value: string) {
  return new Date(value).toLocaleDateString("ko-KR", { ...KOREA, year: "numeric", month: "long", day: "numeric" });
}

/** "12월 3일" */
export function formatMonthDay(value: string) {
  return new Date(value).toLocaleDateString("ko-KR", { ...KOREA, month: "long", day: "numeric" });
}
