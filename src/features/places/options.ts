import { Globe, UsersRound, LockKeyhole, Flag, Check, X } from "lucide-react";
export type Editor = "memo" | "icon" | "visit" | "visibility";
export const visibilityOptions = [
  { value: "public", label: "전체 공개", icon: Globe },
  { value: "closeFriends", label: "친한 친구", icon: UsersRound },
  { value: "private", label: "나만 보기", icon: LockKeyhole },
] as const;
export const visitOptions = [
  { value: "wantToGo", label: "가고 싶어요", icon: Flag },
  { value: "visited", label: "다녀왔어요", icon: Check },
  { value: null, label: "표시 안 함", icon: X },
] as const;
