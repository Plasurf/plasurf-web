import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PrivacyPolicy } from "@/features/privacy/components/privacy-policy";
import { privacyVersions } from "@/features/privacy/policy";

export const metadata: Metadata = { title: "개인정보 처리방침" };

// The versions are the files in the image, fixed at build time; other dates are 404.
export const dynamicParams = false;

export function generateStaticParams() {
  return privacyVersions().map(({ effectiveOn }) => ({ effectiveOn }));
}

/** One version as published, by its effective date: /privacy/YYYY-MM-DD. */
export default async function PrivacyVersionPage({ params }: { params: Promise<{ effectiveOn: string }> }) {
  const { effectiveOn } = await params;
  const versions = privacyVersions();
  const version = versions.find((item) => item.effectiveOn === effectiveOn);
  if (!version) notFound();
  return <PrivacyPolicy kind="version" version={version} versions={versions} />;
}
