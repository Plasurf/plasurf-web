import type { SeedProfile } from "./store/model";
import { DEMO_FOLLOWERS, demoProfile, friends } from "./data";
import { suggestedProfiles } from "./suggestions";

// Background members let the mock paginate the same counts shown on profiles.
const names = ["서연", "도윤", "지우", "하준", "수아", "시우", "예린", "민재", "채원", "유나", "준서", "다은"];
const members: SeedProfile[] = Array.from({ length: 160 }, (_, index) => ({
  id: `member-${index + 1}`,
  username: `surfer.${String(index + 1).padStart(3, "0")}`,
  nickname: [0, 4, 8].includes(index) ? null : names[index % names.length],
  photoId: null,
  bio: "걷다가 마음에 드는 장소를 모아요.",
  followerCount: 0,
  followingCount: 0,
}));
const featured = [...friends, ...suggestedProfiles.map((item) => item.profile)];
export const connectionProfiles = [...featured, ...members];
const following = new Map<string, Set<string>>();

function follows(profileId: string) {
  let ids = following.get(profileId);
  if (!ids) {
    ids = new Set();
    following.set(profileId, ids);
  }
  return ids;
}

for (const profile of featured) {
  const friend = friends.some((person) => person.id === profile.id);
  if (friend) follows(profile.id).add(demoProfile.id);
  members.slice(0, profile.followingCount - Number(friend)).forEach((member) => follows(profile.id).add(member.id));
  members.slice(0, profile.followerCount).forEach((member) => follows(member.id).add(profile.id));
}
members.slice(0, DEMO_FOLLOWERS - friends.length).forEach((member) => follows(member.id).add(demoProfile.id));
// Every friend follows the suggested profiles: friends of friends for the demo profile.
for (const friend of friends) for (const { profile } of suggestedProfiles) follows(friend.id).add(profile.id);

export function mockFollowingIds(profileId: string) {
  return [...(following.get(profileId) ?? [])];
}
export function mockFollowerIds(profileId: string) {
  return connectionProfiles.filter((profile) => following.get(profile.id)?.has(profileId)).map((profile) => profile.id);
}
