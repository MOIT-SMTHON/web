/**
 * 내 방향(heading) 계산 도우미. 각도는 모두 ° 단위, 북=0, 시계 방향.
 * 지도 방향 표시에만 쓰고 서버로 보내거나 저장하지 않는다.
 */
import { storage } from '../lib/storage';

const RAD = Math.PI / 180;

export const norm360 = (d: number) => ((d % 360) + 360) % 360;

/** from → to 로 가는 가장 짧은 회전 (-180 ~ 180). 359° → 1° 는 +2° */
export function shortestDelta(from: number, to: number): number {
  return ((((to - from) % 360) + 540) % 360) - 180;
}

/** 화면이 기기 기본 방향에서 몇 도 돌아가 있는지 (가로로 돌리면 90/270) */
export function screenAngle(): number {
  const a = typeof screen !== 'undefined' ? screen.orientation?.angle : undefined;
  if (typeof a === 'number') return a;
  const legacy = (window as unknown as { orientation?: number }).orientation; // 옛 iOS
  return typeof legacy === 'number' ? legacy : 0;
}

/**
 * deviceorientation(absolute)의 alpha·beta·gamma → 사용자가 보고 있는 방향.
 *
 * (360 - alpha)는 폰을 바닥에 눕혔을 때만 맞고, 지도를 보며 폰을 세워 들면 크게 틀어진다.
 * 그래서 기기 축을 지구 좌표(x=동, y=북, z=위)로 돌려
 *   "화면 위쪽" 방향(눕혔을 때 앞) + "폰 뒷면" 방향(세웠을 때 앞)
 * 을 더한 벡터의 수평 방향을 쓴다. 눕히면 (360 - alpha)와 같고, 세워도 맞는다.
 * 화면 회전(screenAngle)은 "화면 위쪽" 축에 반영한다. 회전 행렬은 W3C DeviceOrientation 명세(Z-X'-Y'').
 */
export function headingFromEuler(alpha: number, beta: number, gamma: number, screenDeg = 0): number | null {
  const cZ = Math.cos(alpha * RAD), sZ = Math.sin(alpha * RAD);
  const cX = Math.cos(beta * RAD), sX = Math.sin(beta * RAD);
  const cY = Math.cos(gamma * RAD), sY = Math.sin(gamma * RAD);
  // 기기 x(오른쪽)·y(위쪽) 축과 뒷면(-z) 방향의 수평 성분 (동, 북)
  const xE = cZ * cY - sZ * sX * sY, xN = sZ * cY + cZ * sX * sY;
  const yE = -sZ * cX, yN = cZ * cX;
  const backE = -cZ * sY - sZ * sX * cY, backN = -sZ * sY + cZ * sX * cY;
  // 화면 위쪽 = 기기 위쪽 축을 화면 회전만큼 돌린 것
  const c = Math.cos(screenDeg * RAD), s = Math.sin(screenDeg * RAD);
  const e = c * yE + s * xE + backE;
  const n = c * yN + s * xN + backN;
  if (Math.hypot(e, n) < 0.05) return null; // 폰을 거의 하늘로 향하게 든 경우 등: 방향을 모름
  return norm360(Math.atan2(e, n) / RAD);
}

/* ── 아이폰 방향 센서 권한 ─────────────────────────────── */

type PermissionFn = () => Promise<'granted' | 'denied'>;
const requestFn = (): PermissionFn | undefined =>
  typeof DeviceOrientationEvent !== 'undefined'
    ? (DeviceOrientationEvent as unknown as { requestPermission?: PermissionFn }).requestPermission
    : undefined;

/** 방향 센서 권한 요청 함수가 있는지 (iOS 13+는 사용자가 눌러야 함. 최근 크롬에도 있지만 바로 허용됨) */
export const orientationNeedsPermission = () => typeof requestFn() === 'function';

export type OrientationPermission = 'granted' | 'denied' | 'unknown';
/** 이 기기에서 전에 허용·거부했는지 (iOS는 앱을 다시 열면 다시 물어야 할 수도 있어 참고용) */
export const savedOrientationPermission = (): OrientationPermission => storage.get<OrientationPermission>('heading.permission', 'unknown');

/** 반드시 사용자 탭 안에서 부른다 */
export async function requestOrientationPermission(): Promise<OrientationPermission> {
  const fn = requestFn();
  if (!fn) return 'granted';
  try {
    const r = (await fn.call(DeviceOrientationEvent)) === 'granted' ? 'granted' : 'denied';
    storage.set('heading.permission', r);
    notify();
    return r;
  } catch {
    return 'unknown';
  }
}

// 권한 안내 화면에서 허용하면 지도가 바로 센서를 듣도록 알린다
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());
export function onOrientationPermissionChange(l: () => void): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}
