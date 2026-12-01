import { OtherProfileScreen } from "@/features/profiles/components/other-profile";

export default async function OtherProfilePage({
  params,
}: {
  params: Promise<{ profileId: string }>;
}) {
  const { profileId } = await params;
  return <OtherProfileScreen key={profileId} id={profileId} />;
}
