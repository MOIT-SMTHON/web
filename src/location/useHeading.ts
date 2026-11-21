/**
 * 지도 위 "내가 보는/움직이는 방향". 지도 화면이 보일 때만 센서를 듣는다.
 *
 * 우선순위
 *  1. 앱(웹뷰)이 보낸 { type: 'heading' } — 최근 3초 안
 *  2. GPS 이동 방향 — 1.5m/s 이상으로 움직이고 값이 있을 때 (데모 위치면 안 씀)
 *  3. 나침반 — iOS webkitCompassHeading / 안드로이드 deviceorientationabsolute
 *  4. 모름 → null (점만 보여 준다. 오류는 띄우지 않는다)
 *
 * 반환하는 각도는 0~360으로 되감지 않은 "누적 각도"다. 359° → 1° 일 때 361°가 되어
 * CSS transition이 한 바퀴 돌지 않는다. 화면에서는 rotate(${deg}deg)로 그대로 쓴다.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { isInApp, subscribeAppMessages } from '../native/bridge';
import {
  headingFromEuler,
  norm360,
  onOrientationPermissionChange,
  orientationNeedsPermission,
  requestOrientationPermission,
  savedOrientationPermission,
  screenAngle,
  shortestDelta,
} from './heading';
import type { Coords } from './types';

const GPS_MIN_SPEED = 1.5; // m/s, 빠르게 걷는 정도
const APP_FRESH_MS = 3000;
const COMPASS_FRESH_MS = 2000;
const GPS_FRESH_MS = 5000; // 멈추면 위치 갱신이 끊길 수 있어, 오래된 이동 방향은 버리고 나침반으로
const COMPASS_SMOOTH = 0.25; // 나침반은 떨려서 조금씩 따라간다 (GPS·앱 값은 바로, CSS transition이 이어 줌)
const MIN_STEP = 0.5; // 이보다 작게 바뀌면 다시 그리지 않는다

type Raw = { deg: number; at: number };

interface Options {
  /** 지도 화면이 열려 있는지 (닫히면 센서 해제) */
  active: boolean;
  /** 실제 기기 위치 (GPS 이동 방향·속도). 데모 위치면 null을 넘긴다 */
  gps: Coords | null;
}

export interface HeadingState {
  /** 누적 각도(°). 모르면 null */
  deg: number | null;
  source: 'app' | 'gps' | 'compass' | null;
  /** 아이폰: 사용자가 눌러야 하는 "방향 켜기" 버튼을 보여 줄지 */
  needsPermission: boolean;
  requestPermission(): Promise<void>;
}

/** 탭이 보이는지 */
function useDocumentVisible(): boolean {
  const [v, setV] = useState(() => document.visibilityState === 'visible');
  useEffect(() => {
    const on = () => setV(document.visibilityState === 'visible');
    document.addEventListener('visibilitychange', on);
    return () => document.removeEventListener('visibilitychange', on);
  }, []);
  return v;
}

export function useHeading({ active, gps }: Options): HeadingState {
  const visible = useDocumentVisible();
  const listening = active && visible;
  const canRequest = orientationNeedsPermission();
  const [permission, setPermission] = useState(savedOrientationPermission);
  // 방향 이벤트가 하나라도 왔는지 (값이 비어 있어도). 크롬·안드로이드는 바로 오고(센서가 없으면 빈 값),
  // 아이폰은 권한을 받기 전엔 아예 안 온다 → 안 올 때만 "방향 켜기" 버튼을 보인다.
  // (크롬도 requestPermission이 있어서 함수가 있는지만으로는 아이폰인지 알 수 없다)
  const [alive, setAlive] = useState(false);
  const [waited, setWaited] = useState(false);

  const app = useRef<Raw | null>(null);
  const compass = useRef<Raw | null>(null);
  const gpsRef = useRef<Coords | null>(gps);
  const gpsAt = useRef(0);
  if (gpsRef.current !== gps) gpsAt.current = Date.now(); // 위치가 새로 올 때마다 새 객체
  gpsRef.current = gps;

  const [state, setState] = useState<{ deg: number | null; source: HeadingState['source'] }>({ deg: null, source: null });
  const shown = useRef<number | null>(null); // 누적 각도
  const shownSource = useRef<HeadingState['source']>(null);
  const frame = useRef(0);

  /** 지금 쓸 값 고르기 → 누적 각도로 이어 붙이기 */
  const update = useCallback(() => {
    frame.current = 0;
    const now = Date.now();
    let target: number | null = null;
    let source: HeadingState['source'] = null;
    const g = gpsRef.current;
    if (app.current && now - app.current.at < APP_FRESH_MS) {
      target = app.current.deg;
      source = 'app';
    } else if (g && now - gpsAt.current < GPS_FRESH_MS && g.heading != null && Number.isFinite(g.heading) && (g.speed ?? 0) >= GPS_MIN_SPEED) {
      target = norm360(g.heading);
      source = 'gps';
    } else if (compass.current && now - compass.current.at < COMPASS_FRESH_MS) {
      target = compass.current.deg;
      source = 'compass';
    }
    if (target == null) {
      if (shown.current != null) {
        shown.current = null;
        shownSource.current = null;
        setState({ deg: null, source: null });
      }
      return;
    }
    const prev = shown.current;
    const next = prev == null ? target : prev + shortestDelta(prev, target) * (source === 'compass' ? COMPASS_SMOOTH : 1);
    if (prev != null && Math.abs(next - prev) < MIN_STEP && source === shownSource.current) return;
    shown.current = next;
    shownSource.current = source;
    setState({ deg: next, source });
    // 나침반은 목표까지 조금씩 따라가므로, 센서 값이 뜸하게 와도 다 따라갈 때까지 다음 프레임에서 이어 간다
    if (source === 'compass' && Math.abs(shortestDelta(next, target)) >= MIN_STEP) frame.current = requestAnimationFrame(() => updateRef.current());
  }, []);
  const updateRef = useRef(update);
  updateRef.current = update;
  const schedule = useCallback(() => {
    if (!frame.current) frame.current = requestAnimationFrame(update);
  }, [update]);

  // GPS 값이 바뀌면 다시 고른다
  useEffect(() => {
    if (listening) schedule();
  }, [listening, gps?.heading, gps?.speed, schedule]);

  // 오래된 값 정리 (센서가 멈추면 점만 보이게)
  useEffect(() => {
    if (!listening) return;
    const t = setInterval(schedule, 1000);
    return () => clearInterval(t);
  }, [listening, schedule]);

  // 앱 메시지
  useEffect(() => {
    if (!listening || !isInApp()) return;
    return subscribeAppMessages((msg) => {
      if (msg.type !== 'heading') return;
      app.current = { deg: msg.heading, at: Date.now() };
      schedule();
    });
  }, [listening, schedule]);

  // 권한 안내 화면 등에서 허용하면 바로 반영
  useEffect(() => onOrientationPermissionChange(() => setPermission(savedOrientationPermission())), []);

  // 나침반 (권한이 없으면 이벤트가 안 올 뿐이라 일단 듣는다)
  useEffect(() => {
    if (!listening) return;
    const onEvent = (e: DeviceOrientationEvent, absolute: boolean) => {
      setAlive(true);
      const ios = (e as DeviceOrientationEvent & { webkitCompassHeading?: number }).webkitCompassHeading;
      let deg: number | null = null;
      if (typeof ios === 'number' && ios >= 0) deg = norm360(ios + screenAngle());
      else if (absolute && e.alpha != null && e.beta != null && e.gamma != null) deg = headingFromEuler(e.alpha, e.beta, e.gamma, screenAngle());
      if (deg == null) return;
      compass.current = { deg, at: Date.now() };
      schedule();
    };
    // 안드로이드 크롬: 북쪽 기준 값은 deviceorientationabsolute. 없으면 absolute=true인 deviceorientation.
    // 휴대폰에서 상대값(absolute=false)의 alpha는 북쪽 기준이 아니라 쓰면 방향이 틀린다 → 쓰지 않는다.
    // 예외: PC(데스크톱 브라우저)는 실제 센서가 없어 상대값은 개발자 도구 Sensors 에뮬레이션뿐이므로 확인용으로 받아 준다.
    const hasAbsolute = 'ondeviceorientationabsolute' in window;
    const desktop = !/Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent) && !(navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent));
    let absSeen = false;
    const onAbs = (e: Event) => {
      if ((e as DeviceOrientationEvent).alpha != null) absSeen = true;
      onEvent(e as DeviceOrientationEvent, true);
    };
    const onRel = (e: Event) => {
      const ev = e as DeviceOrientationEvent;
      onEvent(ev, hasAbsolute ? desktop && !absSeen : ev.absolute);
    };
    if (hasAbsolute) window.addEventListener('deviceorientationabsolute', onAbs);
    window.addEventListener('deviceorientation', onRel);
    const t = setTimeout(() => setWaited(true), 1500);
    return () => {
      if (hasAbsolute) window.removeEventListener('deviceorientationabsolute', onAbs);
      window.removeEventListener('deviceorientation', onRel);
      clearTimeout(t);
      compass.current = null;
    };
    // permission: 권한 안내 화면에서 허용하면 다시 붙여 이벤트를 받는다
  }, [listening, permission, schedule]);

  useEffect(
    () => () => {
      cancelAnimationFrame(frame.current);
      frame.current = 0; // 0으로 돌려놔야 다시 붙었을 때(StrictMode 등) schedule이 다시 동작한다
    },
    [],
  );

  const requestPermission = useCallback(async () => {
    setPermission(await requestOrientationPermission());
  }, []);

  const needsPermission = canRequest && !isInApp() && waited && !alive && permission !== 'denied';

  return { deg: state.deg, source: state.source, needsPermission, requestPermission };
}
