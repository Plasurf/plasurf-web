"use client";
import { MAX_BIO, MAX_NICKNAME } from "@/lib/data/profiles";
import { textLength } from "@/lib/data/text";
import { normalizeUsername } from "@/lib/data/username";
import { useUIStore } from "@/shared/ui/provider";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, Globe, Pencil } from "lucide-react";
import { api } from "@/lib/api/client";
import type { Profile } from "@/lib/api/types";
import { preparePostImage } from "@/lib/post-image";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { profileFormSchema, type ProfileFormValues } from "@/features/profiles/forms";
import { useUpdateProfile } from "@/features/profiles/queries";
import { Avatar } from "@/shared/ui/components";
import styles from "@/features/profiles/components/profile-editor.module.css";

export function ProfileEditor({
  profile,
  onClose,
  onBusyChange,
}: {
  profile: Profile;
  onClose: () => void;
  onBusyChange?: (busy: boolean) => void;
}) {
  const notify = useUIStore((state) => state.notify);
  const inputRef = useRef<HTMLInputElement>(null);
  const selection = useRef(0);
  const [photo, setPhoto] = useState(profile.photo);
  const [file, setFile] = useState<File | null>(null);
  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileFormSchema),
    defaultValues: {
      username: profile.username,
      nickname: profile.nickname ?? "",
      bio: profile.bio ?? "",
      visibility: profile.visibility,
    },
  });
  const nickname = useWatch({ control: form.control, name: "nickname" });
  const bio = useWatch({ control: form.control, name: "bio" });
  const username = useWatch({ control: form.control, name: "username" });
  const usernameChanged = normalizeUsername(username) !== profile.username;
  const errors = form.formState.errors;
  const updateProfile = useUpdateProfile();
  const busy = form.formState.isSubmitting;
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    onBusyChange?.(busy);
  }, [busy, onBusyChange]);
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

  async function save(values: ProfileFormValues) {
    if (processing) return;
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
      const nextUsername = normalizeUsername(values.username);
      await updateProfile.mutateAsync({
        ...(nextUsername !== profile.username ? { username: nextUsername } : {}),
        nickname: values.nickname || null,
        bio: values.bio || null,
        visibility: values.visibility,
        ...(nextPhoto?.id !== profile.photo?.id
          ? { photoId: nextPhoto?.id ?? null }
          : {}),
      });
      onClose();
      notify("프로필을 수정했어요.");
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <form onSubmit={form.handleSubmit(save)}>
      <fieldset className={styles.fields} disabled={busy || processing}>
        <div className={styles.photo}>
          <button
            type="button"
            className={styles.phototrigger}
            onClick={() => inputRef.current?.click()}
            aria-label="프로필 사진 변경"
            title="사진을 눌러 변경"
          >
            <Avatar name={nickname || profile.username} photo={photo} large />
            <span className={styles.photohint} aria-hidden="true">
              <Pencil size={14} />
            </span>
          </button>
          {photo && (
            <button
              className={styles.photoremove}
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
          <span className={styles.username}>
            <span aria-hidden="true">@</span>
            <input
              {...form.register("username")}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              aria-invalid={!!errors.username || undefined}
            />
          </span>
          {errors.username ? (
            <small className="field-error" role="alert">{errors.username.message}</small>
          ) : (
            <small>
              {usernameChanged
                ? "바꾸면 지금 사용자명은 30일 동안 다른 사람이 쓸 수 없어요."
                : "영문 소문자, 숫자, 밑줄(_), 마침표(.)로 1~30자"}
            </small>
          )}
        </label>
        <label className="form-field">
          닉네임
          <input
            {...form.register("nickname")}
            placeholder="나를 부르는 이름"
            aria-invalid={!!errors.nickname || undefined}
          />
          <small className={`char-count ${errors.nickname ? "field-error" : ""}`}>{textLength(nickname)}/{MAX_NICKNAME}</small>
        </label>
        <label className="form-field">
          소개
          <textarea
            {...form.register("bio")}
            placeholder="좋아하는 장소, 나만의 취향을 알려 주세요."
            rows={3}
            aria-invalid={!!errors.bio || undefined}
          />
          <small className={`char-count ${errors.bio ? "field-error" : ""}`}>{textLength(bio)}/{MAX_BIO}</small>
        </label>
        <label className="form-field">
          프로필 공개 설정
          <span className="select-wrap">
            <Globe size={16} />
            <select {...form.register("visibility")}>
              <option value="public">공개 프로필</option>
              <option value="private">비공개 프로필</option>
            </select>
            <ChevronDown size={16} />
          </span>
        </label>
      </fieldset>
      {processing && (
        <p className={styles.status} role="status">
          사진을 준비하는 중…
        </p>
      )}
      {(error ||
        form.formState.errors.nickname ||
        form.formState.errors.bio) && (
          <p className={styles.error} role="alert">
            {error ||
              form.formState.errors.nickname?.message ||
              form.formState.errors.bio?.message}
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
  );
}
