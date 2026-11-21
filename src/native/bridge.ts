/**
 * 웹 ↔ 안드로이드 앱(Expo 웹뷰) 메시지 규약 (기획서 8장).
 * 모든 메시지는 JSON 문자열 { type, ... }.
 */
import type { Coords } from '../location/types';

export type AppToWebMessage =
  | { type: 'location'; coords: Coords }
  | { type: 'openCapsule'; capsuleId: number }
  /** 앱이 아는 내 방향 (° 북=0, 시계 방향). 오면 웹 센서보다 우선 */
  | { type: 'heading'; heading: number; source: 'compass' | 'gps' };

export type WebToAppMessage =
  | { type: 'auth'; accessToken: string | null }
  | { type: 'refreshGeofences' }
  | { type: 'ready' };

interface RNWebView {
  postMessage(data: string): void;
}
declare global {
  interface Window {
    ReactNativeWebView?: RNWebView;
  }
}

/** 앱 껍데기 안의 웹뷰인지 */
export function isInApp(): boolean {
  return typeof window !== 'undefined' && !!window.ReactNativeWebView;
}

export function postToApp(msg: WebToAppMessage): void {
  if (!isInApp()) return;
  try {
    window.ReactNativeWebView!.postMessage(JSON.stringify(msg));
  } catch (e) {
    console.warn('postToApp failed', e);
  }
}

function parse(raw: unknown): AppToWebMessage | null {
  try {
    const msg = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!msg || typeof msg !== 'object' || typeof (msg as { type?: unknown }).type !== 'string') return null;
    const m = msg as AppToWebMessage;
    if (m.type === 'location') {
      const c = m.coords;
      if (!c || typeof c.latitude !== 'number' || typeof c.longitude !== 'number') return null;
      const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
      return {
        type: 'location',
        coords: { latitude: c.latitude, longitude: c.longitude, accuracy: c.accuracy ?? null, heading: num(c.heading), speed: num(c.speed) },
      };
    }
    if (m.type === 'heading') {
      const h = Number(m.heading);
      if (!Number.isFinite(h)) return null;
      return { type: 'heading', heading: ((h % 360) + 360) % 360, source: m.source === 'gps' ? 'gps' : 'compass' };
    }
    if (m.type === 'openCapsule') {
      const id = Number(m.capsuleId);
      return Number.isFinite(id) ? { type: 'openCapsule', capsuleId: id } : null;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * 앱 메시지 구독. 안드로이드 웹뷰는 document로, iOS는 window로 오므로 둘 다 듣는다.
 * 반환값으로 구독 해제.
 */
export function subscribeAppMessages(handler: (msg: AppToWebMessage) => void): () => void {
  const listener = (e: Event) => {
    const msg = parse((e as MessageEvent).data);
    if (msg) handler(msg);
  };
  window.addEventListener('message', listener);
  document.addEventListener('message', listener);
  return () => {
    window.removeEventListener('message', listener);
    document.removeEventListener('message', listener);
  };
}
