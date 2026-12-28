import type { Metadata } from "next";
import { connection } from "next/server";
import { PrivacyPolicy } from "@/features/privacy/components/privacy-policy";
import { currentPrivacyVersion, koreanToday, privacyVersions } from "@/features/privacy/policy";

export const metadata: Metadata = { title: "개인정보 처리방침" };

/**
 * The policy in effect, chosen per request: an image built before a new
 * version's effective date still switches to it on that date.
 */
export default async function PrivacyPage() {
  await connection();
  const versions = privacyVersions();
  const today = koreanToday();
  const current = currentPrivacyVersion(versions, today);
  return <PrivacyPolicy kind="current" version={current} versions={versions} today={today} />;
}
