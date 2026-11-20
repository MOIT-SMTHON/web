import { env } from '../config/env';

let promise: Promise<typeof kakao> | null = null;

/** 카카오맵 SDK(지도 + services)를 한 번만 불러온다 */
export function loadKakao(): Promise<typeof kakao> {
  if (promise) return promise;
  promise = new Promise((resolve, reject) => {
    if (window.kakao?.maps) {
      window.kakao.maps.load(() => resolve(window.kakao!));
      return;
    }
    const s = document.createElement('script');
    s.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${encodeURIComponent(env.kakaoKey)}&autoload=false&libraries=services`;
    s.async = true;
    s.onload = () => {
      if (!window.kakao?.maps) {
        reject(new Error('카카오맵을 불러오지 못했어요 (도메인 등록·키 확인)'));
        return;
      }
      window.kakao.maps.load(() => resolve(window.kakao!));
    };
    s.onerror = () => {
      promise = null;
      reject(new Error('카카오맵을 불러오지 못했어요. 인터넷 연결을 확인해 주세요'));
    };
    document.head.appendChild(s);
  });
  return promise;
}

/** 토큰(CSS 변수) 값을 읽는다 — 카카오 도형은 CSS를 못 쓰므로 색을 여기서 가져온다 */
export function cssVar(name: string, fallback = ''): string {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
}
export function cssNum(name: string, fallback: number): number {
  const n = parseFloat(cssVar(name));
  return Number.isFinite(n) ? n : fallback;
}
