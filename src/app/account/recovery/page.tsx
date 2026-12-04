import { Suspense } from "react";
import { RecoveryScreen } from "@/features/account/components/recovery-screen";

export default function AccountRecoveryPage() {
  return (
    <Suspense>
      <RecoveryScreen />
    </Suspense>
  );
}
