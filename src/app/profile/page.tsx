import { Suspense } from "react";
import { ProfileScreen } from "@/components/profile";
import { Loading } from "@/components/ui";

export default function ProfilePage() {
  return (
    <Suspense fallback={<Loading />}>
      <ProfileScreen />
    </Suspense>
  );
}
