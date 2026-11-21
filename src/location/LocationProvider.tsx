/**
 * 위치 공급자 — 웹 코드에서 위치를 받는 곳은 여기 하나뿐이다 (기획서 8장).
 *  - 앱(안드로이드 웹뷰): 네이티브가 postMessage로 { type: 'location', coords } 전달
 *  - 브라우저(PWA): navigator.geolocation.watchPosition
 *  - 데모 모드: 지도를 길게 눌러 정한 가상 위치가 위 둘을 덮어쓴다
 * 나머지 코드는 useLocation()의 coords만 쓰고, 위치가 어디서 오는지 모른다.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { isInApp, subscribeAppMessages } from '../native/bridge';
import { storage } from '../lib/storage';
import { DEMO_ACCURACY_M } from '../lib/stages';
import { demoAllowed } from '../lib/demoAccess';
import type { Coords, LatLng, LocationSource, LocationStatus } from './types';

interface LocationValue {
  /** 실제로 쓰는 위치 (데모면 가상 위치) */
  coords: Coords | null;
  source: LocationSource | null;
  status: LocationStatus;
  /** 실제 기기 위치 (데모 중에도 계속 갱신) */
  realCoords: Coords | null;
  demo: {
    /** `?demo=1`로 데모 기능을 연 기기인지 (아니면 데모 UI를 숨김) */
    allowed: boolean;
    enabled: boolean;
    setEnabled(on: boolean): void;
    /** 가상 위치로 이동 (데모 모드가 꺼져 있으면 켠다) */
    moveTo(p: LatLng): void;
    /** 가상 위치를 지우고 실제 위치로 */
    reset(): void;
    position: LatLng | null;
  };
  /** 권한 안내 화면 등에서 다시 요청 */
  retry(): void;
}

const Ctx = createContext<LocationValue | null>(null);

export function LocationProvider({ children }: { children: ReactNode }) {
  const [realCoords, setRealCoords] = useState<Coords | null>(null);
  const [realSource, setRealSource] = useState<LocationSource | null>(null);
  const [status, setStatus] = useState<LocationStatus>('locating');
  const [demoEnabled, setDemoEnabledState] = useState<boolean>(() => demoAllowed && storage.get('demo.enabled', false));
  const [demoPos, setDemoPos] = useState<LatLng | null>(() => storage.get<LatLng | null>('demo.position', null));
  const [attempt, setAttempt] = useState(0);

  // 앱 → 웹 위치 메시지 (앱 안에서만)
  useEffect(() => {
    if (!isInApp()) return;
    return subscribeAppMessages((msg) => {
      if (msg.type === 'location') {
        setRealCoords(msg.coords);
        setRealSource('app');
        setStatus('ok');
      }
    });
  }, []);

  // 브라우저 geolocation (앱이 아니면)
  useEffect(() => {
    if (isInApp()) return;
    if (!('geolocation' in navigator)) {
      setStatus('unavailable');
      return;
    }
    setStatus((s) => (s === 'ok' ? s : 'locating'));
    const id = navigator.geolocation.watchPosition(
      (p) => {
        setRealCoords({
          latitude: p.coords.latitude,
          longitude: p.coords.longitude,
          accuracy: p.coords.accuracy ?? null,
          heading: p.coords.heading,
          speed: p.coords.speed,
        });
        setRealSource('browser');
        setStatus('ok');
      },
      (err) => {
        console.warn('geolocation error', err.code, err.message);
        setStatus(err.code === err.PERMISSION_DENIED ? 'denied' : 'unavailable');
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 },
    );
    return () => navigator.geolocation.clearWatch(id);
  }, [attempt]);

  const setEnabled = useCallback((on: boolean) => {
    if (on && !demoAllowed) return;
    setDemoEnabledState(on);
    storage.set('demo.enabled', on);
  }, []);

  const moveTo = useCallback(
    (p: LatLng) => {
      setDemoPos(p);
      storage.set('demo.position', p);
      setEnabled(true);
    },
    [setEnabled],
  );

  const reset = useCallback(() => {
    setDemoPos(null);
    storage.remove('demo.position');
  }, []);

  const value = useMemo<LocationValue>(() => {
    const useDemo = demoEnabled && demoPos;
    const coords: Coords | null = useDemo
      ? { latitude: demoPos.lat, longitude: demoPos.lng, accuracy: DEMO_ACCURACY_M }
      : realCoords;
    return {
      coords,
      source: useDemo ? 'demo' : realSource,
      status: useDemo ? 'ok' : status,
      realCoords,
      demo: { allowed: demoAllowed, enabled: demoEnabled, setEnabled, moveTo, reset, position: demoPos },
      retry: () => setAttempt((n) => n + 1),
    };
  }, [demoEnabled, demoPos, realCoords, realSource, status, setEnabled, moveTo, reset]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useLocation(): LocationValue {
  const v = useContext(Ctx);
  if (!v) throw new Error('useLocation은 LocationProvider 안에서만 쓸 수 있어요');
  return v;
}

export const toLatLng = (c: Coords): LatLng => ({ lat: c.latitude, lng: c.longitude });
