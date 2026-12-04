import { Suspense } from "react";
import { AuthResultScreen } from "@/features/auth/components/auth-result-screen";

/** Where the member API's OAuth callback sends the browser (303). */
export default function OAuthResultPage() {
  return (
    <Suspense>
      <AuthResultScreen />
    </Suspense>
  );
}
