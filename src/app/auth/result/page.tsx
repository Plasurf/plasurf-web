import { Suspense } from "react";
import { AuthResultScreen } from "@/components/auth";
export default function AuthResultPage() {
  return (
    <Suspense>
      <AuthResultScreen />
    </Suspense>
  );
}
