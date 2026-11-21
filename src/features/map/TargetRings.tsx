/**
 * 목표 추억 하나의 원을 그린다 (원은 추억 기준, 내 위치 기준이 아님).
 *  - 400m 안(FOG): 흐린 안개 원. 중심은 서버가 일부러 어긋나게 준 값이라 정확한 위치는 드러나지 않음
 *  - 200m 안(REVEALED): 추억 중심의 200m 원 + 100m 원 (과녁). 추억 아이콘은 아직 안 보임
 *  - 100m 안(OPENABLE): 100m 원 (아이콘은 CapsuleLayer가 그림)
 */
import { Fragment } from 'react';
import { MapCircle } from '../../components/map/MapShapes';
import { cssNum, cssVar } from '../../kakao/loadKakao';
import { OPEN_RADIUS_M, REVEAL_RADIUS_M } from '../../lib/stages';
import type { MapCapsule } from './useMapCapsules';

export function TargetRings({ target }: { target: MapCapsule | null }) {
  if (!target) return null;
  // 목표·단계가 바뀌면 원을 새로 만든다 (이전 원의 모양이 남지 않게)
  const key = `${target.id}-${target.stage}`;
  const ringColor = cssVar('--ring-color', '#e2604f');
  const stroke = cssNum('--ring-stroke-opacity', 0.5);

  if (target.stage === 'FOG' && target.fog) {
    return (
      <MapCircle
        key={key}
        center={target.fog.center}
        radius={target.fog.radius}
        fillColor={cssVar('--capsule-fog-area-color', '#8f8fa0')}
        fillOpacity={cssNum('--capsule-fog-area-opacity', 0.3)}
        strokeOpacity={0.5}
        strokeStyle="dash"
        zIndex={1}
      />
    );
  }
  if (!target.exact) return null;
  if (target.stage === 'REVEALED') {
    return (
      <Fragment key={key}>
        <MapCircle center={target.exact} radius={REVEAL_RADIUS_M} fillColor={ringColor} fillOpacity={cssNum('--ring-200-opacity', 0.09)} strokeOpacity={stroke} strokeStyle="dash" zIndex={1} />
        <MapCircle center={target.exact} radius={OPEN_RADIUS_M} fillColor={ringColor} fillOpacity={cssNum('--ring-100-opacity', 0.15)} strokeOpacity={stroke} strokeWeight={2} zIndex={2} />
      </Fragment>
    );
  }
  if (target.stage === 'OPENABLE') {
    return (
      <MapCircle
        key={key}
        center={target.exact}
        radius={OPEN_RADIUS_M}
        fillColor={cssVar('--capsule-openable', '#f5b400')}
        fillOpacity={cssNum('--ring-100-opacity', 0.15)}
        strokeOpacity={0.8}
        strokeWeight={2}
        zIndex={2}
      />
    );
  }
  return null;
}
