import { Suspense } from "react";
import { LoginScreen } from "@/components/auth";
export default function LoginPage() {
  return (
    <Suspense>
      <LoginScreen />
    </Suspense>
  );
}
