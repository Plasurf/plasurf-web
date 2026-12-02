import { Suspense } from "react";
import { Home } from "@/features/home/components/home";
export default function HomePage() {
  return (
    <Suspense>
      <Home />
    </Suspense>
  );
}
