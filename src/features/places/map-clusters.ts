/**
 * Grouping pins that overlap on screen (policy: 지도 — 현재 확대 수준에서 화면상
 * 가까운 핀을 묶고 고유 장소 수를 표시). Works in container pixels, so the
 * groups follow the zoom level; panning doesn't change them.
 */
export type ScreenPoint = { id: string; x: number; y: number };

/**
 * Greedy grouping in the given order (put the places that matter most
 * first): each point not yet taken starts a group with every free point
 * within `radius` pixels of it. Groups whose centres still end up within
 * `mergeRadius` of each other (a count circle is larger than a dot) are then
 * merged, so no two group markers overlap. Points
 * in `apart` (the selected place) always stay on their own. Returns groups of
 * ids; a group of one is a single pin.
 */
export function groupPoints(points: ScreenPoint[], radius: number, apart: ReadonlySet<string> = new Set(), mergeRadius = radius): string[][] {
  const taken = new Set<string>();
  const groups: string[][] = [];
  for (const seed of points) {
    if (taken.has(seed.id)) continue;
    taken.add(seed.id);
    const group = [seed.id];
    if (!apart.has(seed.id)) {
      for (const other of points) {
        if (taken.has(other.id) || apart.has(other.id)) continue;
        if (Math.hypot(other.x - seed.x, other.y - seed.y) <= radius) {
          taken.add(other.id);
          group.push(other.id);
        }
      }
    }
    groups.push(group);
  }
  return mergeNearby(groups, new Map(points.map((point) => [point.id, point])), mergeRadius, apart);
}

function mergeNearby(groups: string[][], at: Map<string, ScreenPoint>, radius: number, apart: ReadonlySet<string>) {
  const centre = (ids: string[]) => ({
    x: ids.reduce((sum, id) => sum + at.get(id)!.x, 0) / ids.length,
    y: ids.reduce((sum, id) => sum + at.get(id)!.y, 0) / ids.length,
  });
  const free = (ids: string[]) => !ids.some((id) => apart.has(id));
  let merged = true;
  while (merged) {
    merged = false;
    outer: for (let i = 0; i < groups.length; i++) {
      if (!free(groups[i])) continue;
      for (let j = i + 1; j < groups.length; j++) {
        if (!free(groups[j]) || (groups[i].length === 1 && groups[j].length === 1)) continue;
        const a = centre(groups[i]), b = centre(groups[j]);
        if (Math.hypot(a.x - b.x, a.y - b.y) <= radius) {
          groups[i] = [...groups[i], ...groups[j]];
          groups.splice(j, 1);
          merged = true;
          break outer;
        }
      }
    }
  }
  return groups;
}
