import type { LatLng } from '../location/types';

const R = 6371008.8;
const rad = (d: number) => (d * Math.PI) / 180;

/** 하버사인 거리 (m) */
export function distanceM(a: LatLng, b: LatLng): number {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** a에서 b 방향으로 meters만큼 이동한 점 (짧은 거리용 근사) */
export function moveToward(a: LatLng, b: LatLng, meters: number): LatLng {
  const d = distanceM(a, b);
  if (d === 0 || meters >= d) return { ...b };
  const t = meters / d;
  return { lat: a.lat + (b.lat - a.lat) * t, lng: a.lng + (b.lng - a.lng) * t };
}

export function formatDistance(m: number): string {
  if (m < 1000) return `${Math.round(m)}m`;
  return `${(m / 1000).toFixed(m < 10000 ? 1 : 0)}km`;
}
