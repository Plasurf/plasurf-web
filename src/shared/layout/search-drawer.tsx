"use client";

import { MAX_PLACE_QUERY } from "@/lib/data/places";
import { MAX_USERNAME_QUERY } from "@/lib/data/profiles";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, X } from "lucide-react";
import { ProfileListPerson } from "@/features/profiles/components/profile-list-person";
import { ProfilePreview } from "@/features/profiles/components/profile-preview";
import { useProfileSearch } from "@/features/profiles/queries";
import type { ProfileRef } from "@/lib/data/types";
import { Loading, Modal } from "@/shared/ui/components";
import styles from "./search-drawer.module.css";

export function SearchDrawer({
  viewerId,
  placeSearch,
  onPlaceSearchChange,
  onClose,
}: {
  viewerId: string;
  placeSearch: string;
  onPlaceSearchChange: (value: string) => void;
  onClose: () => void;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<"places" | "people">("places");
  const [personSearch, setPersonSearch] = useState("");
  const [submitted, setSubmitted] = useState("");
  const [selected, setSelected] = useState<ProfileRef>();
  const searchingPeople = mode === "people";
  const value = searchingPeople ? personSearch : placeSearch;
  const inputLabel = searchingPeople ? "사용자명 검색" : "장소 이름 검색";
  const term = searchingPeople ? personSearch.trim().replace(/^@/, "").toLowerCase() : "";
  const query = useProfileSearch(term === submitted ? submitted : "");

  useEffect(() => {
    const timeout = window.setTimeout(() => setSubmitted(term), 250);
    return () => window.clearTimeout(timeout);
  }, [term]);

  function changeSearch(next: string) {
    if (searchingPeople) setPersonSearch(next.slice(0, next.startsWith("@") ? 31 : 30));
    else onPlaceSearchChange(next);
  }

  function findPlaces(input: string) {
    const keyword = input.trim();
    if (!keyword) return;
    onClose();
    router.push(`/explore?q=${encodeURIComponent(keyword)}`);
  }

  if (selected) {
    return <ProfilePreview profile={selected} onClose={() => setSelected(undefined)} onNavigate={onClose} />;
  }

  const people = query.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <Modal title="검색" side onClose={onClose}>
      <form
        className="explore-search"
        onSubmit={(event) => {
          event.preventDefault();
          if (searchingPeople) setSubmitted(term);
          else findPlaces(placeSearch);
        }}
      >
        <Search size={18} aria-hidden="true" />
        <input
          aria-label={inputLabel}
          placeholder={inputLabel}
          autoFocus
          autoCapitalize="none"
          autoComplete="off"
          spellCheck={false}
          enterKeyHint="search"
          // A username may be typed with its "@".
          maxLength={searchingPeople ? MAX_USERNAME_QUERY + 1 : MAX_PLACE_QUERY}
          value={value}
          onChange={(event) => changeSearch(event.target.value)}
        />
        {value && (
          <button type="button" aria-label="검색어 지우기" onClick={() => changeSearch("")}>
            <X size={16} />
          </button>
        )}
      </form>
      <div className={styles.modes} role="group" aria-label="검색 대상">
        <button type="button" aria-pressed={!searchingPeople} onClick={() => setMode("places")}>
          장소
        </button>
        <button type="button" aria-pressed={searchingPeople} onClick={() => setMode("people")}>
          프로필
        </button>
      </div>
      {searchingPeople ? (
        <>
          {!term && <p className={styles.feedback}>사용자명의 일부만 입력해도 찾을 수 있어요.</p>}
          {term && (term !== submitted || query.isPending) && <Loading text="프로필을 검색하고 있어요" />}
          {people.length > 0 && (
            <ul className={styles.results} aria-label="프로필 검색 결과">
              {people.map((profile, index) => (
                <li key={profile.id}>
                  <ProfileListPerson
                    profile={profile}
                    index={index}
                    own={profile.id === viewerId}
                    onOpen={() => setSelected(profile)}
                    onNavigate={onClose}
                  />
                </li>
              ))}
            </ul>
          )}
          {query.isError ? (
            <div className={styles.feedback} role="alert">
              <p>프로필 검색 결과를 불러오지 못했어요.</p>
              <button
                type="button"
                className="button secondary"
                disabled={query.isFetching}
                onClick={() => void (query.isFetchNextPageError ? query.fetchNextPage() : query.refetch())}
              >
                다시 시도
              </button>
            </div>
          ) : term && term === submitted && query.isSuccess && !people.length ? (
            <p className={styles.feedback} role="status">검색 결과가 없어요.</p>
          ) : query.hasNextPage ? (
            <button
              type="button"
              className={`button secondary ${styles.more}`}
              disabled={query.isFetchingNextPage}
              onClick={() => void query.fetchNextPage()}
            >
              {query.isFetchingNextPage ? "불러오는 중…" : "더 보기"}
            </button>
          ) : null}
        </>
      ) : (
        <div className="search-suggestions">
          <h3>이런 장소는 어때요?</h3>
          {["오후", "성수", "서울", "페이지"].map((suggestion) => (
            <button
              type="button"
              key={suggestion}
              onClick={() => {
                onPlaceSearchChange(suggestion);
                findPlaces(suggestion);
              }}
            >
              <span><Search size={18} /></span>
              <strong>{suggestion}</strong>
              <small>장소 검색</small>
            </button>
          ))}
        </div>
      )}
    </Modal>
  );
}
