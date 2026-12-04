"use client";
import { routes } from "@/shared/routes";
import { MAX_MEMO } from "@/lib/data/records";
import { textLength } from "@/lib/data/text";
import layoutStyles from "./place-detail.module.css";
import { Check, LockKeyhole } from "lucide-react";
import type { MyProfile, PlaceDetail, PlaceRecord } from "@/lib/data/types";
import { Modal, TypeIcon, Loading } from "@/shared/ui/components";
import { ReviewViewer } from "@/features/reviews/components/review-viewer";
import { visibilityOptions, visitOptions } from "../options";
import { usePlaceOptions } from "../queries";
import type { usePlaceRecordEditor } from "../use-place-record-editor";
export function PlaceRecordDialogs({ id, record, place, profile, editing }: {
  id: string; record: PlaceRecord; place: PlaceDetail["place"]; profile: MyProfile | null; editing: ReturnType<typeof usePlaceRecordEditor>;
}) {
  const { editor, memo, setMemo, busy, editError, setEditError, viewingReview, setViewingReview, deleting, setDeleting, setEditor, patch, apply } = editing;
  const optionsQuery = usePlaceOptions(editor === "icon");
  const options = optionsQuery.data;
  const review = record.representativeRecord;
  const reviewLink = routes.placeReview(id);
  const scope = visibilityOptions.find((option) => option.value === record.visibility) ?? visibilityOptions[0];
  return <div className={layoutStyles.root}>
    {editor === "memo" && (
      <Modal
        title="나만의 메모"
        onClose={() => setEditor(null)}
        className="place-edit-modal"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void apply({ memo: memo.trim() || null }, "메모를 저장했어요.");
          }}
        >
          <label className="visually-hidden" htmlFor="place-memo">
            개인 메모
          </label>
          <textarea
            id="place-memo"
            className="place-memo-input"
            value={memo}
            aria-invalid={textLength(memo) > MAX_MEMO || undefined}
            disabled={busy}
            onChange={(e) => setMemo(e.target.value)}
            placeholder="다음에 올 때 기억할 것"
            autoFocus
          />
          <div className="place-memo-meta">
            <span>
              <LockKeyhole size={12} />
              나만 볼 수 있어요
            </span>
            <span className={textLength(memo) > MAX_MEMO ? "field-error" : undefined}>
              {textLength(memo)} / {MAX_MEMO}
            </span>
          </div>
          {editError && (
            <p className="field-error" role="alert">
              {editError}
            </p>
          )}
          <div className="modal-actions">
            <button
              type="button"
              className="button secondary"
              disabled={busy}
              onClick={() => setEditor(null)}
            >
              취소
            </button>
            <button
              type="submit"
              className="button"
              disabled={busy || memo === (record.memo ?? "") || textLength(memo) > MAX_MEMO}
            >
              {busy ? "저장 중…" : "저장"}
            </button>
          </div>
        </form>
      </Modal>
    )}
    {editor === "icon" && (
      <Modal
        title="지도 아이콘"
        onClose={() => setEditor(null)}
        className="place-edit-modal"
      >
        {!record.saved && (
          <p className="place-icon-save-hint">
            다른 아이콘을 고르면 내 장소에도 저장돼요.
          </p>
        )}
        {optionsQuery.isPending && <Loading text="아이콘을 불러오는 중" />}
        {optionsQuery.error && <div role="alert"><p>{optionsQuery.error.message}</p><button className="text-link" onClick={() => void optionsQuery.refetch()}>다시 시도</button></div>}
        <div className="place-icon-choices">
          {[
            { code: null, label: "기본" },
            ...(options?.savedPlaceIcons ?? []),
          ].map((option) => (
            <button
              type="button"
              key={option.code ?? "default"}
              disabled={busy}
              aria-pressed={record.savedPlaceIconCode === option.code}
              onClick={() => {
                if (!record.saved && option.code === null) {
                  setEditor(null);
                  return;
                }
                void apply(
                  {
                    ...(!record.saved ? { saved: true } : {}),
                    savedPlaceIconCode: option.code,
                  },
                  record.saved
                    ? "지도 아이콘을 바꿨어요."
                    : "선택한 아이콘으로 내 장소에 저장했어요.",
                );
              }}
            >
              <TypeIcon
                type={option.code ?? place.primaryType.code}
                size={25}
              />
              <span>{option.label}</span>
              {record.savedPlaceIconCode === option.code && (
                <Check size={13} className="place-choice-check" />
              )}
            </button>
          ))}
        </div>
        {editError && (
          <p className="field-error" role="alert">
            {editError}
          </p>
        )}
      </Modal>
    )}
    {editor === "visit" && (
      <Modal
        title="방문 표시"
        onClose={() => setEditor(null)}
        className="place-edit-modal"
      >
        <div className="place-choice-list">
          {visitOptions.map((option) => (
            <button
              type="button"
              key={option.value ?? "unset"}
              disabled={busy}
              aria-pressed={record.visitStatus === option.value}
              onClick={() =>
                void apply(
                  { visitStatus: option.value },
                  "방문 표시를 바꿨어요.",
                )
              }
            >
              <option.icon size={20} />
              <span>{option.label}</span>
              {record.visitStatus === option.value && <Check size={17} />}
            </button>
          ))}
        </div>
        {editError && (
          <p className="field-error" role="alert">
            {editError}
          </p>
        )}
      </Modal>
    )}
    {editor === "visibility" && (
      <Modal
        title="저장·리뷰 공개 범위"
        onClose={() => setEditor(null)}
        className="place-edit-modal"
      >
        <div className="place-choice-list">
          {visibilityOptions.map((option) => (
            <button
              type="button"
              key={option.value}
              disabled={busy}
              aria-pressed={scope.value === option.value}
              onClick={() =>
                void apply(
                  { visibility: option.value },
                  "공개 범위를 바꿨어요.",
                )
              }
            >
              <option.icon size={20} />
              <span>{option.label}</span>
              {scope.value === option.value && <Check size={17} />}
            </button>
          ))}
        </div>
        {editError && (
          <p className="field-error" role="alert">
            {editError}
          </p>
        )}
      </Modal>
    )}
    {viewingReview && review && (
      <ReviewViewer
        review={review}
        profile={profile ?? null}
        placeName={place.name}
        editHref={reviewLink}
        onClose={() => setViewingReview(false)}
        onDelete={() => {
          setEditError("");
          setDeleting(true);
        }}
      />
    )}
    {deleting && (
      <Modal title="리뷰를 삭제할까요?" onClose={() => setDeleting(false)}>
        <p className="muted">
          리뷰의 별점과 글, 사진이 삭제돼요. 저장·메모·방문 표시는 그대로
          남아요.
        </p>
        {editError && (
          <p className="field-error" role="alert">
            {editError}
          </p>
        )}
        <div className="modal-actions">
          <button
            className="button secondary"
            disabled={busy}
            onClick={() => setDeleting(false)}
          >
            취소
          </button>
          <button
            className="button"
            disabled={busy}
            onClick={async () => {
              if (
                await patch(
                  { representativeRecord: null },
                  "리뷰를 삭제했어요.",
                )
              ) {
                setDeleting(false);
                setViewingReview(false);
              }
            }}
          >
            {busy ? "삭제 중…" : "리뷰 삭제"}
          </button>
        </div>
      </Modal>
    )}
  </div>;
}
