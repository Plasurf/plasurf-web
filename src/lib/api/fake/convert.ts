import type * as Api from "../contract";
import type { ProfileRef } from "../../data/types";
import { accessPaths, apiMedia } from "./media";

// The mock store's domain values in the member API's shape (the reverse of
// lib/api/convert.ts). Only the fake server uses these.

export function apiProfileRef(profile: ProfileRef): Api.ProfileRef {
  return {
    id: profile.id,
    username: profile.username,
    nickname: profile.nickname,
    photo: profile.photo ? apiMedia(profile.photo, accessPaths.profilePhoto(profile.id, profile.photo.id)) : null,
  };
}
