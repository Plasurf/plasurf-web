import { DataError } from "../../data/errors";
import type { MediaRef } from "../../data/types";
import { imageProblem, MAX_IMAGE_BYTES } from "../../data/media";
import { convertForDisplay, sniffImage } from "../convert";
import { SafetyStore } from "./safety";

/** Media uploads (lib/data/media.ts). */
export class MediaStore extends SafetyStore {
  async uploadMedia(file: Blob & { name?: string }): Promise<MediaRef> {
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
        : new DataError("IMAGE_INVALID", "사진 파일을 읽지 못했어요.", "invalid");
    // The Mock panel can make conversion fail.
    const url = this.db.dev?.photoFailure ? null : await convertForDisplay(bytes, sniffed.type);
    if (!url)
      throw new DataError("IMAGE_CONVERSION_FAILED", "사진을 변환하지 못했어요. 다른 사진을 선택해 주세요.", "unavailable");
    const id = `media-${crypto.randomUUID()}`;
    this.db.media[id] = { profileId: account.profile.id, url };
    try {
      this.persist();
    } catch (error) {
      delete this.db.media[id];
      throw error;
    }
    return { id, url };
  }
}
