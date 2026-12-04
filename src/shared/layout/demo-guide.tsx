"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { RotateCcw } from "lucide-react";
import { useRefreshSession } from "@/features/auth/hooks";
import { clearAllReviewDrafts } from "@/features/reviews/review-draft";
import { DEMO_CODE, demoControls } from "@/lib/demo";
import { Modal } from "@/shared/ui/components";
import { useUIStore } from "@/shared/ui/provider";

// Shortcuts into the main flows, with the data-layer calls behind each.
const flows = [
  {
    label: "장소를 발견하고 저장하기",
    copy: "추천 둘러보기 · 검색 · 장소 상세 · 북마크",
    href: "/explore",
    calls: "places.search → places.get → records.update",
  },
  {
    label: "프로필에서 내 장소 다시 찾기",
    copy: "저장 목록 · 내 기록 · 검색 · 지도",
    href: "/profile?view=saved",
    calls: "records.mine (saved | recorded)",
  },
  {
    label: "홈 지도에서 주변 찾기",
    copy: "주변 지인 장소 · 새 기록·인기 · 지역 이름 검색",
    href: "/?view=map",
    calls: "places.followingInArea · places.highlights",
  },
  {
    label: "팔로잉의 기록 읽기",
    copy: "게시글 · 장소 리뷰 · 장소 상세",
    href: "/feed",
    calls: "feed.home → records.friendsReviews",
  },
];

/** The prototype guide: flow shortcuts, a new signup, logout and a reset. */
export function DemoGuide({ onClose, onStartSignup, onLogout }: {
  onClose: () => void;
  onStartSignup: () => void;
  onLogout: () => void;
}) {
  const router = useRouter();
  const refresh = useRefreshSession();
  const notify = useUIStore((state) => state.notify);

  async function reset() {
    clearAllReviewDrafts(window.localStorage);
    await demoControls.reset();
    await refresh();
    onClose();
    router.push("/");
    notify("처음의 데모 데이터로 돌아왔어요.");
  }

  return (
    <Modal title="Plasurf 화면 미리보기" onClose={onClose} wide>
      <p className="muted flow-intro">
        깃발은 ‘가고 싶어요’, 북마크는 장소 저장, 메모는 나만 보기로
        연결돼요. 리뷰 쓰기는 별도의 넓은 작성 페이지에서 진행해요.
      </p>
      <div className="flow-list">
        {flows.map((f, i) => (
          <Link key={f.href} href={f.href} onClick={onClose}>
            <span className="flow-number">{i + 1}</span>
            <span>
              <strong>{f.label}</strong>
              <small>{f.copy}</small>
              <code>{f.calls}</code>
            </span>
          </Link>
        ))}
      </div>
      <div className="flow-auth">
        <h3>가입과 재로그인도 체험해 보세요</h3>
        <p>
          화면 체험용 이메일 인증 코드는 {DEMO_CODE}이에요. 로그아웃 후 다시
          로그인하면 저장한 장소가 유지돼요.
        </p>
        <div className="flow-buttons">
          <button className="button secondary" onClick={onStartSignup}>
            신규 가입 체험
          </button>
          <button
            className="button secondary"
            onClick={() => {
              onClose();
              onLogout();
            }}
          >
            로그아웃
          </button>
        </div>
      </div>
      <button className="reset-button" onClick={() => void reset()}>
        <RotateCcw size={14} />
        데모 데이터 초기화
      </button>
    </Modal>
  );
}
