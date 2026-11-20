/** 메인 지도 화면의 데이터 훅 — 그리기(MapScreen)와 분리 */
import { useEffect, useMemo, useState } from 'react';
import { capsuleApi } from '../../api/endpoints';
import { useLocation, toLatLng } from '../../location/LocationProvider';
import { useQuery } from '../../lib/useQuery';
import { useNearby } from './useNearby';
import { isDiscovering, useMapCapsules, type MapCapsule } from './useMapCapsules';
import { useStageAlerts } from './useStageAlerts';

export function useMapPage() {
  const loc = useLocation();
  const me = loc.coords ? toLatLng(loc.coords) : null;
  const known = useQuery(() => capsuleApi.known(), []);
  const nearby = useNearby(loc.coords);
  const capsules = useMapCapsules(known.data, nearby.data?.capsules, me);
  const { alert, dismiss } = useStageAlerts(capsules, nearby.data != null);

  // 안내 대상: 발견 중인 캡슐 중 가장 가까운 것
  const target: MapCapsule | null = useMemo(() => {
    const list = capsules.filter(isDiscovering).filter((c) => c.distance != null);
    list.sort((a, b) => a.distance! - b.distance!);
    return list[0] ?? null;
  }, [capsules]);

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

  return {
    loc,
    me,
    capsules,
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
