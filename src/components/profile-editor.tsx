"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, Globe, Pencil } from "lucide-react";
import { api } from "@/lib/api/client";
import type { Profile } from "@/lib/api/types";
import { preparePostImage } from "@/lib/post-image";
import { usePlasurf } from "./provider";
import { Avatar, Modal } from "./ui";

export function ProfileEditor({
  profile,
  onClose,
}: {
  profile: Profile;
  onClose: () => void;
}) {
  const { refresh, notify } = usePlasurf();
  const inputRef = useRef<HTMLInputElement>(null);
  const selection = useRef(0);
  const [photo, setPhoto] = useState(profile.photo);
  const [file, setFile] = useState<File | null>(null);
  const [nickname, setNickname] = useState(profile.nickname ?? "");
  const [bio, setBio] = useState(profile.bio ?? "");
  const [visibility, setVisibility] = useState(profile.visibility);
  const [processing, setProcessing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(
    () => () => {
      selection.current++;
    },
    [],
  );

  async function choosePhoto(selected: File) {
    const current = ++selection.current;
    setProcessing(true);
    setError("");
    try {
      const prepared = await preparePostImage(selected);
      if (selection.current === current) {
        setFile(prepared.file);
        setPhoto({ id: "profile-photo-preview", url: prepared.url });
      }
    } catch (e) {
      if (selection.current === current) setError((e as Error).message);
    } finally {
      if (selection.current === current) setProcessing(false);
    }
  }

  async function save() {
    if (busy || processing) return;
    setBusy(true);
    setError("");
    try {
      let nextPhoto = photo;
      if (file) {
        const uploaded = await api.uploadMedia(file);
        nextPhoto = { id: uploaded.id, url: photo!.url };
        // Retain the uploaded ID so a failed profile save can retry without uploading again.
        setPhoto(nextPhoto);
        setFile(null);
      }
      await api.patchProfile({
        nickname: nickname.trim() || null,
        bio: bio.trim() || null,
        visibility,
        ...(nextPhoto?.id !== profile.photo?.id
          ? { photoId: nextPhoto?.id ?? null }
          : {}),
      });
      await refresh();
      onClose();
      notify("프로필을 수정했어요.");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      title="프로필 편집"
      onClose={() => {
        if (!busy) onClose();
      }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <fieldset
          className="profile-editor-fields"
          disabled={busy || processing}
        >
          <div className="profile-editor-photo">
            <button
              type="button"
              className="profile-editor-photo-trigger"
              onClick={() => inputRef.current?.click()}
              aria-label="프로필 사진 변경"
              title="사진을 눌러 변경"
            >
              <Avatar name={nickname || profile.username} photo={photo} large />
              <span className="profile-editor-photo-hint" aria-hidden="true">
                <Pencil size={14} />
              </span>
            </button>
            {photo && (
              <button
                className="profile-editor-photo-remove"
                type="button"
                onClick={() => {
                  setPhoto(null);
                  setFile(null);
                  setError("");
                }}
              >
                사진 삭제
              </button>
            )}
            <input
              ref={inputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              hidden
              aria-label="프로필 사진 파일 선택"
              onChange={(e) => {
                const selected = e.target.files?.[0];
                e.target.value = "";
                if (selected) void choosePhoto(selected);
              }}
            />
          </div>
          <label className="form-field">
            사용자명
            <input value={`@${profile.username}`} disabled />
            <small>사용자명은 가입 후 변경할 수 없어요.</small>
          </label>
          <label className="form-field">
            닉네임
            <input
              value={nickname}
              maxLength={20}
              onChange={(e) => setNickname(e.target.value)}
              placeholder="나를 부르는 이름"
            />
            <small className="char-count">{nickname.length}/20</small>
          </label>
          <label className="form-field">
            소개
            <textarea
              value={bio}
              maxLength={200}
              onChange={(e) => setBio(e.target.value)}
              placeholder="좋아하는 장소, 나만의 취향을 알려 주세요."
              rows={3}
            />
            <small className="char-count">{bio.length}/200</small>
          </label>
          <label className="form-field">
            프로필 공개 설정
            <span className="select-wrap">
              <Globe size={16} />
              <select
                value={visibility}
                onChange={(e) =>
                  setVisibility(e.target.value as "public" | "private")
                }
              >
                <option value="public">공개 프로필</option>
                <option value="private">비공개 프로필</option>
              </select>
              <ChevronDown size={16} />
            </span>
          </label>
        </fieldset>
        {processing && (
          <p className="profile-editor-status" role="status">
            사진을 준비하는 중…
          </p>
        )}
        {error && (
          <p className="profile-editor-error" role="alert">
            {error}
          </p>
        )}
        <div className="modal-actions">
          <button
            type="button"
            className="button secondary"
            disabled={busy}
            onClick={onClose}
          >
            취소
          </button>
          <button
            className="button"
            type="submit"
            disabled={busy || processing}
          >
            {busy ? "저장 중…" : "변경 사항 저장"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
