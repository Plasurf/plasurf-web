import type { Schema } from "@/lib/api/types";

type Entry = Schema["MyPlaceRecordEntry"];

export const profileFilters = [
  { key: "all", name: "전체" },
  { key: "saved", name: "저장한 곳" },
  { key: "recorded", name: "기록 남긴 곳" },
  { key: "wantToGo", name: "가고 싶은 곳" },
  { key: "visited", name: "다녀온 곳" },
  { key: "unset", name: "방문 미설정" },
  { key: "private", name: "나만 보기" },
] as const;

export type ProfileFilter = (typeof profileFilters)[number]["key"];

export function mergeProfileEntries(saved: Entry[], recorded: Entry[]) {
  return [...new Map([...saved, ...recorded].map((entry) => [entry.place.id, entry])).values()];
}

export function filterProfileEntries(entries: Entry[], filter: ProfileFilter, query = "") {
  return entries.filter(({ place, record }) => {
    const matches =
      filter === "all" ? true :
      filter === "saved" ? record.saved :
      filter === "recorded" ? !!(record.memo || record.visitStatus || record.representativeRecord) :
      filter === "private" ? record.visibility === "private" :
      filter === "unset" ? !record.visitStatus :
      record.visitStatus === filter;
    return matches && place.name.includes(query.trim());
  });
}

export function readProfileFilter(params: Pick<URLSearchParams, "get">): ProfileFilter {
  const filter = params.get("filter");
  if (profileFilters.some((item) => item.key === filter)) return filter as ProfileFilter;
  return params.get("view") === "recorded" ? "recorded" :
    params.get("view") === "saved" ? "saved" : "all";
}
