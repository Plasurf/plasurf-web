import type { Metadata } from "next";
import localFont from "next/font/local";
import { PlasurfProvider } from "@/app/providers";
import { AppShell } from "@/shared/layout/app-shell";
import "./globals.css";
import "./responsive.css";
import "./instagram.css";
import "./plasurf.css";
import "./place.css";
import "./post.css";

const pretendard = localFont({
  src: "../../public/fonts/PretendardVariable.woff2",
  display: "swap",
  variable: "--font-pretendard",
  weight: "100 900",
});
export const metadata: Metadata = {
  title: {
    default: "Plasurf — 장소를 모으다, 취향을 찾다",
    template: "%s · Plasurf",
  },
  description:
    "좋아하는 장소를 모으고, 지인의 취향에서 새로운 장소를 발견하세요. Plasurf 기능 흐름 미리보기.",
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ko" data-scroll-behavior="smooth">
      <body className={pretendard.variable}>
        <PlasurfProvider>
          <AppShell>{children}</AppShell>
        </PlasurfProvider>
      </body>
    </html>
  );
}
