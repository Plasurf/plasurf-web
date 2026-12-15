import { ConsentDocumentScreen } from "@/features/auth/components/consent-document-screen";

/** A published consent document version: the sign-up's documentUrl `/legal/{code}/{version}`. */
export default async function ConsentDocumentPage({
  params,
}: {
  params: Promise<{ code: string; version: string }>;
}) {
  const { code, version } = await params;
  return <ConsentDocumentScreen key={`${code}/${version}`} code={decodeURIComponent(code)} version={decodeURIComponent(version)} />;
}
