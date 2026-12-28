import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

// 개인정보 처리방침 (plasurf-docs: 회원 웹의 개인정보 처리방침). The texts are
// static files, one per effective date (src/content/privacy/YYYY-MM-DD.md),
// read per request on the server (next.config.ts traces them into the
// standalone output); see that folder's README.

export type PrivacyVersion = {
  /** The Korean date it takes effect, YYYY-MM-DD: also its address. */
  effectiveOn: string;
  /** Markdown. */
  content: string;
  /** A stand-in until the reviewed text arrives; a production image refuses it. */
  placeholder: boolean;
};

export const PLACEHOLDER_MARK = "<!-- plasurf:placeholder -->";
const FOLDER = join(process.cwd(), "src/content/privacy");
const FILE = /^(\d{4}-\d{2}-\d{2})\.md$/;

/** Every version, newest effective date first. */
export function privacyVersions(): PrivacyVersion[] {
  return readdirSync(FOLDER)
    .flatMap((name) => {
      const day = FILE.exec(name)?.[1];
      if (!day) return [];
      const text = readFileSync(join(FOLDER, name), "utf8").replace(/^﻿/, "");
      const placeholder = text.startsWith(PLACEHOLDER_MARK);
      return [{ effectiveOn: day, content: placeholder ? text.slice(PLACEHOLDER_MARK.length).trimStart() : text, placeholder }];
    })
    .sort((a, b) => (a.effectiveOn < b.effectiveOn ? 1 : -1));
}

/** Today in Korea, YYYY-MM-DD. */
export function koreanToday(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/**
 * The version in effect on `today`: the latest whose date has come. There must
 * be one (a unit test checks today's).
 */
export function currentPrivacyVersion(versions: PrivacyVersion[], today: string): PrivacyVersion {
  const current = versions.find(({ effectiveOn }) => effectiveOn <= today);
  if (!current) throw new Error(`No privacy policy in effect on ${today} (src/content/privacy)`);
  return current;
}
