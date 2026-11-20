import type { LocationSource } from '../../location/types';

/** 내 위치 점 (펄스). 데모 위치면 다른 색 */
export function MyLocationDot({ source }: { source: LocationSource | null }) {
  return (
    <span className={`me-dot${source === 'demo' ? ' me-dot--demo' : ''}`} aria-label={source === 'demo' ? '가상 위치(데모)' : '내 위치'}>
      <span className="me-dot-pulse" />
      <span className="me-dot-core" />
    </span>
  );
}
