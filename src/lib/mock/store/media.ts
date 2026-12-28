import { DataError } from "../../data/errors";
import type * as Api from "../../api/contract";
import { HEIC_GUIDE, imageProblem, MAX_IMAGE_BYTES, MAX_IMAGE_PIXELS } from "../../data/media";
import { convertForDisplay, sniffImage } from "../convert";
import { SafetyStore } from "./safety";
import { accessPaths } from "./model";

/** Upload addresses per account in a rolling hour (API: 이미지 업로드 주소 발급). */
export const UPLOAD_ISSUES_PER_HOUR = 60;
const UPLOAD_ISSUE_WINDOW_MS = 60 * 60_000;

/** Member images (API: 이미지 업로드). */
export class MediaStore extends SafetyStore {
  /** The display URL of an uploaded image (not the seed's): the upload status route. */
  storedMediaUrl(id: string): string | undefined {
    return this.db.media[id]?.url;
  }

  /**
   * Counts an issued upload address (API: 이미지 업로드 주소 발급): 60 per
   * account in the last 60 minutes, whether or not the file ever arrives.
   * Past that, 429 with the seconds until the oldest issue leaves the window.
   */
  countUploadIssue() {
    const accountId = this.accountId();
    const now = this.now();
    this.db.uploadIssues ??= {};
    const recent = (this.db.uploadIssues[accountId] ?? []).filter((at) => now - at < UPLOAD_ISSUE_WINDOW_MS);
    if (recent.length >= UPLOAD_ISSUES_PER_HOUR) {
      const wait = Math.max(1, Math.ceil((Math.min(...recent) + UPLOAD_ISSUE_WINDOW_MS - now) / 1000));
      throw new DataError("MEDIA_UPLOAD_RATE_LIMITED", "사진을 너무 많이 올렸어요. 잠시 후 다시 시도해 주세요.", "invalid", wait);
    }
    this.db.uploadIssues[accountId] = [...recent, now];
    this.persist();
  }

  /** Checks, converts and keeps an image; `id` is the one the upload was issued under. */
  async uploadMedia(file: Blob & { name?: string }, id = `media-${crypto.randomUUID()}`): Promise<Api.MediaRef> {
    const account = this.account();
    if (!file?.size) throw new DataError("IMAGE_INVALID", "사진 파일을 확인해 주세요.", "invalid");
    const problem = imageProblem({ type: file.type, name: file.name, size: file.size });
    if (problem) throw new DataError(file.size > MAX_IMAGE_BYTES ? "IMAGE_TOO_LARGE" : "IMAGE_TYPE_UNSUPPORTED", problem, "invalid");
    const bytes = new Uint8Array(await file.arrayBuffer());
    // The real format decides, not the name or declared type.
    const sniffed = sniffImage(bytes);
    if ("problem" in sniffed)
      throw sniffed.problem === "animated"
        ? new DataError("IMAGE_ANIMATED", "움직이는 이미지(GIF 등)는 올릴 수 없어요.", "invalid")
        // A HEIC under another name or type: the content decides.
        : sniffed.problem === "heic" ? new DataError("IMAGE_TYPE_UNSUPPORTED", HEIC_GUIDE, "invalid")
        : new DataError("IMAGE_INVALID", "사진 파일을 읽지 못했어요.", "invalid");
    // The Mock panel can make conversion fail.
    const url = this.db.dev?.photoFailure ? null : await convertForDisplay(bytes, sniffed.type, MAX_IMAGE_PIXELS);
    if (url === "tooLarge") throw new DataError("IMAGE_TOO_LARGE", "사진은 한 장당 20MB, 5천만 화소 이하로 선택해 주세요.", "invalid");
    if (!url)
      throw new DataError("IMAGE_CONVERSION_FAILED", "사진을 변환하지 못했어요. 다른 사진을 선택해 주세요.", "unavailable");
    this.db.media[id] = { profileId: account.profile.id, url };
    this.persist();
    return { id, accessPath: accessPaths.preview(id) };
  }
}
