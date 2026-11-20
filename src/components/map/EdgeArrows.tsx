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

/**
 * insetTop/insetBottom: 지도 위를 덮는 상단 바·하단 시트 높이(px). 화살표는 그 사이 보이는 영역 가장자리에 그린다.
 */
export function EdgeArrows({ targets, insetTop = 0, insetBottom = 0 }: { targets: EdgeTarget[]; insetTop?: number; insetBottom?: number }) {
  const map = useKakaoMapInstance();
  const [, setTick] = useState(0);
  const rerender = () => setTick((t) => t + 1);
  useMapEvent('bounds_changed', rerender);
  useMapEvent('idle', rerender);
  if (!map) return null;

  const proj = map.getProjection();
  const centerPt = proj.containerPointFromCoords(map.getCenter());
  const w = centerPt.x * 2;
  const h = centerPt.y * 2;
  // 실제로 보이는 영역
  const top = insetTop;
  const bottom = Math.max(top + 2 * INSET + 1, h - insetBottom);
  const cx = w / 2;
  const cy = (top + bottom) / 2;

  return (
    <div className="edge-arrows" aria-hidden={false}>
      {targets.map((t) => {
        const p = proj.containerPointFromCoords(toKakao(t.position));
        if (p.x >= 0 && p.x <= w && p.y >= top && p.y <= bottom) return null; // 보이는 영역 안
        const dx = p.x - cx;
        const dy = p.y - cy;
        const angle = Math.atan2(dy, dx);
        // 보이는 영역 가운데에서 테두리(INSET 안쪽)까지 같은 방향으로 늘린 점
        const sx = (w / 2 - INSET) / Math.abs(dx || 1e-6);
        const sy = ((bottom - top) / 2 - INSET) / Math.abs(dy || 1e-6);
        const s = Math.min(sx, sy);
        const x = cx + dx * s;
        const y = cy + dy * s;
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
