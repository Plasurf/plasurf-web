import { Suspense } from "react";
import { SignupScreen } from "@/features/auth/components/signup-screen";

export default function SignupPage() {
  // The step is read from the address (?step=).
  return (
    <Suspense>
      <SignupScreen />
    </Suspense>
  );
}
