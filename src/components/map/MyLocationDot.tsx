import type { LocationSource } from '../../location/types';

/**
 * 내 위치 점 (펄스). 데모 위치면 다른 색.
 * heading(누적 각도 °, 북=0)이 있으면 점 뒤에 부채꼴로 내가 보는/움직이는 방향을 그린다.
 * 카카오 지도는 늘 북쪽이 위라서 heading만큼 돌리면 된다.
 */
export function MyLocationDot({ source, heading = null }: { source: LocationSource | null; heading?: number | null }) {
  const demo = source === 'demo';
  return (
    <span className={`me-dot${demo ? ' me-dot--demo' : ''}`} aria-label={demo ? '가상 위치(데모)' : '내 위치'}>
      {heading != null && (
        <span className="me-dot-heading" style={{ transform: `rotate(${heading}deg)` }} data-heading={Math.round(((heading % 360) + 360) % 360)}>
          <svg viewBox="-50 -50 100 100" aria-hidden="true">
            <defs>
              <radialGradient id="me-heading-fade" cx="0" cy="0" r="46" gradientUnits="userSpaceOnUse">
                <stop offset="0.15" stopColor="var(--me-heading)" stopOpacity="0.55" />
                <stop offset="1" stopColor="var(--me-heading)" stopOpacity="0" />
              </radialGradient>
            </defs>
            {/* 위(북)를 향한 60° 부채꼴: 반지름 46, 좌우 30° */}
            <path d="M0 0 L-23 -39.84 A46 46 0 0 1 23 -39.84 Z" fill="url(#me-heading-fade)" />
          </svg>
        </span>
      )}
      <span className="me-dot-pulse" />
      <span className="me-dot-core" />
    </span>
  );
}
