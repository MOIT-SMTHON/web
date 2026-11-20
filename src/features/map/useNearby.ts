/**
 * 주변 캡슐(nearby) 가져오기. 기획서 8장: 위치가 20m 이상 바뀌거나 10초가 지났을 때만 다시 부른다.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { capsuleApi } from '../../api/endpoints';
import type { NearbyResponse } from '../../api/types';
import { distanceM } from '../../lib/geo';
import type { Coords } from '../../location/types';

const MIN_MOVE_M = 20;
const MAX_AGE_MS = 10_000;

export function useNearby(coords: Coords | null) {
  const [data, setData] = useState<NearbyResponse | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const last = useRef<{ lat: number; lng: number; t: number } | null>(null);
  const coordsRef = useRef(coords);
  coordsRef.current = coords;
  const ctrl = useRef<AbortController | null>(null);

  const fetchNow = useCallback(async () => {
    const c = coordsRef.current;
    if (!c) return;
    ctrl.current?.abort();
    const ac = new AbortController();
    ctrl.current = ac;
    last.current = { lat: c.latitude, lng: c.longitude, t: Date.now() };
    try {
      const r = await capsuleApi.nearby(
        { lat: c.latitude, lng: c.longitude, accuracy: c.accuracy ?? undefined },
        ac.signal,
      );
      if (!ac.signal.aborted) {
        setData(r);
        setError(null);
      }
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setError(e as Error);
    }
  }, []);

  // 위치 변화: 20m 이상 움직였거나 10초가 지났으면
  useEffect(() => {
    if (!coords) return;
    const l = last.current;
    const moved = l ? distanceM({ lat: l.lat, lng: l.lng }, { lat: coords.latitude, lng: coords.longitude }) : Infinity;
    const age = l ? Date.now() - l.t : Infinity;
    if (moved >= MIN_MOVE_M || age >= MAX_AGE_MS) void fetchNow();
  }, [coords, fetchNow]);

  // 가만히 있어도 10초마다 (친구가 새로 묻은 캡슐 등)
  useEffect(() => {
    const id = window.setInterval(() => {
      const l = last.current;
      if (!l || Date.now() - l.t >= MAX_AGE_MS) void fetchNow();
    }, 2_000);
    return () => window.clearInterval(id);
  }, [fetchNow]);

  useEffect(() => () => ctrl.current?.abort(), []);

  return { data, error, reload: fetchNow };
}
