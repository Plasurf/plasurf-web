// Common input rule (product policy: 공통 입력 기준): lengths are counted on
// the final value — after the field's whitespace handling and NFC
// normalization — in Unicode code points. Screens, the mock store and a real
// server all use this; `string.length` and HTML `maxLength` do not.

/** NFC-normalize after the field's whitespace handling (trim by default). */
export function normalizeText(value: string, { trim = true }: { trim?: boolean } = {}) {
  return (trim ? value.trim() : value).normalize("NFC");
}

/** Length in code points of the normalized value. */
export function textLength(value: string, options?: { trim?: boolean }) {
  return [...normalizeText(value, options)].length;
}

/** The message for text over its limit: "{subject} {max}자 이하로 입력해 주세요." */
export function tooLongMessage(subject: string, max: number) {
  return `${subject} ${max.toLocaleString("ko-KR")}자 이하로 입력해 주세요.`;
}
