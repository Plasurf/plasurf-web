import { Suspense } from "react";
import { ProfileScreen } from "@/features/profiles/components/profile";
import { Loading } from "@/shared/ui/components";

export default function ProfilePage() {
  return (
    <Suspense fallback={<Loading />}>
      <ProfileScreen />
    </Suspense>
  );
}
