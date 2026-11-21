/**
 * 실시간 발견 목록 — 발견 중인 캡슐(안개·위치 공개·열 수 있음)을 정렬하고 이름·단계 문구를 만든다.
 * 지도에는 목록에서 고른 "목표" 하나의 원만 그리고, 나머지는 이 목록으로 본다.
 */
import { isDiscovering, type MapCapsule } from './useMapCapsules';

const STAGE_ORDER: Record<string, number> = { OPENABLE: 0, REVEALED: 1, FOG: 2 };

/** 열 수 있음 → 200m 안 → 400m 안, 같은 단계면 가까운 순 */
export function sortDiscovering(capsules: MapCapsule[]): MapCapsule[] {
  return capsules
    .filter(isDiscovering)
    .sort((a, b) => STAGE_ORDER[a.stage] - STAGE_ORDER[b.stage] || (a.distance ?? Infinity) - (b.distance ?? Infinity));
}

/** 안개 단계에서는 누구 것인지 숨긴다 */
export function capsuleTitle(c: MapCapsule): string {
  if (c.stage === 'FOG' || !c.owner) return '누군가의 추억';
  return `${c.owner.nickname}의 추억`;
}

export function stageBadge(c: MapCapsule): string {
  switch (c.stage) {
    case 'OPENABLE':
      return '열 수 있음';
    case 'REVEALED':
      return '200m 안';
    case 'FOG':
      return '400m 안';
    default:
      return '';
  }
}
