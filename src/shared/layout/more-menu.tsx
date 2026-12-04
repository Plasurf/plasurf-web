"use client";
import Link from "next/link";
import { LogOut, Route, SquarePlus, UserRound } from "lucide-react";
import { Modal } from "@/shared/ui/components";

/** 더 보기: profile settings, the demo guide, a new signup, logout. */
export function MoreMenu({ onClose, onOpenGuide, onStartSignup, onLogout }: {
  onClose: () => void;
  onOpenGuide: () => void;
  onStartSignup: () => void;
  onLogout: () => void;
}) {
  return (
    <Modal title="더 보기" onClose={onClose}>
      <div className="ig-action-list">
        <Link href="/profile" onClick={onClose}>
          <UserRound size={19} />
          프로필 설정
        </Link>
        <button onClick={onOpenGuide}>
          <Route size={19} />
          화면과 이용 흐름
        </button>
        <button onClick={onStartSignup}>
          <SquarePlus size={19} />새 계정 가입 체험
        </button>
        <button onClick={onLogout}>
          <LogOut size={19} />
          로그아웃
        </button>
      </div>
      <p className="ig-version-note">장소를 모으다, 취향을 찾다 · Plasurf</p>
    </Modal>
  );
}
