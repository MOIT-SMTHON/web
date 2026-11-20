/** 화면 밖 캡슐을 지도 가장자리 화살표 + 거리로 보여준다 (4장 지도 UI 원칙) */
import { useState } from 'react';
import type { LatLng } from '../../location/types';
import { formatDistance } from '../../lib/geo';
import { toKakao, useKakaoMapInstance } from './KakaoMap';
import { useMapEvent } from './MapShapes';

export interface EdgeTarget {
  id: number | string;
  position: LatLng;
  distance: number;
  tone: 'fog' | 'locked' | 'openable';
  onClick?(): void;
}

const INSET = 28;

export function EdgeArrows({ targets }: { targets: EdgeTarget[] }) {
  const map = useKakaoMapInstance();
  const [, setTick] = useState(0);
  const rerender = () => setTick((t) => t + 1);
  useMapEvent('bounds_changed', rerender);
  useMapEvent('idle', rerender);
  if (!map) return null;

  const bounds = map.getBounds();
  const proj = map.getProjection();
  const centerPt = proj.containerPointFromCoords(map.getCenter());
  const w = centerPt.x * 2;
  const h = centerPt.y * 2;

  return (
    <div className="edge-arrows" aria-hidden={false}>
      {targets.map((t) => {
        const ll = toKakao(t.position);
        if (bounds.contain(ll)) return null;
        const p = proj.containerPointFromCoords(ll);
        const dx = p.x - centerPt.x;
        const dy = p.y - centerPt.y;
        const angle = Math.atan2(dy, dx);
        // 중심에서 화면 테두리(INSET 안쪽)까지 같은 방향으로 늘린 점
        const sx = (w / 2 - INSET) / Math.abs(dx || 1e-6);
        const sy = (h / 2 - INSET) / Math.abs(dy || 1e-6);
        const s = Math.min(sx, sy);
        const x = centerPt.x + dx * s;
        const y = centerPt.y + dy * s;
        return (
          <button
            key={t.id}
            type="button"
            className={`edge-arrow edge-arrow--${t.tone}`}
            style={{ left: x, top: y }}
            onClick={t.onClick}
            aria-label={`화면 밖 캡슐, ${formatDistance(t.distance)}`}
          >
            <span className="edge-arrow-head" style={{ transform: `rotate(${angle}rad)` }}>
              ➤
            </span>
            <span className="edge-arrow-dist">{formatDistance(t.distance)}</span>
          </button>
        );
      })}
    </div>
  );
}
