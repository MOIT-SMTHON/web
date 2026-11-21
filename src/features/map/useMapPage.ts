/** 메인 지도 화면의 데이터 훅 — 그리기(MapScreen)와 분리 */
import { useEffect, useMemo, useState } from 'react';
import { capsuleApi } from '../../api/endpoints';
import { useLocation, toLatLng } from '../../location/LocationProvider';
import { useQuery } from '../../lib/useQuery';
import { useNearby } from './useNearby';
import { isDiscovering, useMapCapsules, type MapCapsule } from './useMapCapsules';
import { useStageAlerts } from './useStageAlerts';
import { sortDiscovering } from './discovery';

export function useMapPage() {
  const loc = useLocation();
  const me = loc.coords ? toLatLng(loc.coords) : null;
  const known = useQuery(() => capsuleApi.known(), []);
  const nearby = useNearby(loc.coords);
  const capsules = useMapCapsules(known.data, nearby.data?.capsules, me);
  const { alert, dismiss } = useStageAlerts(capsules, nearby.data != null);

  // 실시간 발견 목록 (열 수 있음 → 200m → 400m, 가까운 순)
  const discovering = useMemo(() => sortDiscovering(capsules), [capsules]);

  // 앱이 다시 보이면 known도 다시 (다른 화면에서 열었을 수 있음)
  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === 'visible') {
        void known.reload();
        void nearby.reload();
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const [selectedId, setSelectedId] = useState<number | null>(null);
  const selected = capsules.find((c) => c.id === selectedId) ?? null;

  // 목표: 사용자가 고른 발견 중 캡슐, 없으면 목록 맨 위(가장 진행된·가까운 것)를 자동으로.
  // 고른 캡슐을 열어서 발견 목록에서 빠지면 다시 자동으로 돌아간다.
  const target: MapCapsule | null = (selected && isDiscovering(selected) ? selected : null) ?? discovering[0] ?? null;

  return {
    loc,
    me,
    capsules,
    discovering,
    target,
    nearestDistance: nearby.data?.nearestDistance ?? null,
    nearbyError: nearby.error,
    knownError: known.error,
    alert,
    dismissAlert: dismiss,
    selected,
    select: setSelectedId,
    reload: () => {
      void known.reload();
      void nearby.reload();
    },
  };
}
