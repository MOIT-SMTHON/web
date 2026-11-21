/**
 * 지도에 그릴 캡슐 목록: known(내가 묻은 것 + 내가 연 것, 거리 무관)과
 * nearby(발견 중인 캡슐)를 캡슐 id로 합친다. 같은 id면 nearby가 이긴다(최신 단계·거리).
 */
import { useMemo } from 'react';
import type { KnownCapsule, LockQuestion, LockType, NearbyCapsule, Stage, User } from '../../api/types';
import { stageToState, type CapsuleState } from '../../components/capsule/CapsuleIcon';
import { distanceM } from '../../lib/geo';
import type { LatLng } from '../../location/types';

export interface MapCapsule {
  id: number;
  stage: Stage;
  state: CapsuleState;
  /** 정확한 좌표 (FOG면 없음) */
  exact?: LatLng;
  /** FOG: 어긋난 안개 원 */
  fog?: { center: LatLng; radius: number };
  /** 아이콘을 그릴 자리 (정확한 좌표 또는 안개 원 중심) */
  anchor: LatLng;
  /** 내 위치에서 캡슐까지 (정확한 좌표가 있으면 실시간 계산, FOG는 서버 값) */
  distance: number | null;
  placeName?: string;
  owner?: User;
  createdAt?: string;
  openedAt?: string;
  lock?: { type: LockType; question?: LockQuestion };
  openAt?: string;
  mine: boolean;
}

/** 발견 진행 중인(아직 안 연 친구) 캡슐 */
export const isDiscovering = (c: MapCapsule) => c.stage === 'FOG' || c.stage === 'REVEALED' || c.stage === 'OPENABLE';

export function useMapCapsules(known: KnownCapsule[] | undefined, nearby: NearbyCapsule[] | undefined, me: LatLng | null): MapCapsule[] {
  return useMemo(() => {
    const byId = new Map<number, MapCapsule>();
    for (const k of known ?? []) {
      const exact = { lat: k.lat, lng: k.lng };
      byId.set(k.id, {
        id: k.id,
        stage: k.stage,
        state: stageToState(k.stage),
        exact,
        anchor: exact,
        distance: me ? distanceM(me, exact) : null,
        placeName: k.placeName,
        owner: k.owner,
        createdAt: k.createdAt,
        openedAt: k.openedAt,
        openAt: k.openAt ?? undefined,
        mine: k.stage === 'MINE',
      });
    }
    for (const n of nearby ?? []) {
      const prev = byId.get(n.id);
      const exact = n.lat != null && n.lng != null ? { lat: n.lat, lng: n.lng } : undefined;
      const fog = n.fog ? { center: { lat: n.fog.lat, lng: n.fog.lng }, radius: n.fog.radius } : undefined;
      byId.set(n.id, {
        ...prev,
        id: n.id,
        stage: n.stage,
        state: stageToState(n.stage),
        exact,
        fog,
        anchor: exact ?? fog!.center,
        distance: exact && me ? distanceM(me, exact) : n.distance,
        placeName: n.placeName ?? prev?.placeName,
        owner: n.owner ?? prev?.owner,
        createdAt: n.createdAt ?? prev?.createdAt,
        openedAt: prev?.openedAt,
        lock: n.lock,
        openAt: n.openAt ?? prev?.openAt,
        mine: n.stage === 'MINE',
      });
    }
    return [...byId.values()];
  }, [known, nearby, me?.lat, me?.lng]); // eslint-disable-line react-hooks/exhaustive-deps
}
