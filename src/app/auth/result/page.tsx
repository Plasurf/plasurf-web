import { Suspense } from "react";
import { AuthResultScreen } from "@/features/auth/components/auth-result-screen";
export default function AuthResultPage() {
  return (
    <Suspense>
      <AuthResultScreen />
    </Suspense>
  );
}
