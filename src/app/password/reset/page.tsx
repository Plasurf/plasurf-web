import { Suspense } from "react";
import { ResetPasswordScreen } from "@/features/account/components/password-screens";

export default function ResetPasswordPage() {
  return (
    <Suspense>
      <ResetPasswordScreen />
    </Suspense>
  );
}
