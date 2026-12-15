import { NoticeList } from "@/features/notices/components/notices";
import { notices } from "@/features/notices/notices";

export default function NoticesPage() {
  return <NoticeList notices={notices} />;
}
