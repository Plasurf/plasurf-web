"use client";
import Link from "next/link";
import { LogOut, Newspaper } from "lucide-react";
import { Modal } from "@/shared/ui/components";

/** 더 보기: notices and logout (profile settings live on the profile page). */
export function MoreMenu({ onClose, onLogout }: { onClose: () => void; onLogout: () => void }) {
  return (
    <Modal title="더 보기" onClose={onClose}>
      <div className="action-list">
        <Link href="/notices" onClick={onClose}>
          <Newspaper size={19} />
          공지사항
        </Link>
        <button onClick={onLogout}>
          <LogOut size={19} />
          로그아웃
        </button>
      </div>
      <p className="menu-version-note">장소를 모으다, 취향을 찾다 · Plasurf</p>
    </Modal>
  );
}
