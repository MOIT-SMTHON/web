/** 환경 변수는 여기서만 읽는다. */
const apiBase = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/+$/, '') ?? '';
const kakaoKey = (import.meta.env.VITE_KAKAO_JS_KEY as string | undefined) ?? '';

if (!apiBase) console.error('VITE_API_BASE_URL이 비어 있어요 (.env 확인)');
if (!kakaoKey) console.error('VITE_KAKAO_JS_KEY가 비어 있어요 (.env 확인)');

/**
 * 미리보기(npm run preview, 4173)에서는 VITE_API_VIA_PROXY=true로 빌드해
 * API와 R2 업로드를 vite 프록시로 보낸다 (백엔드·R2 CORS가 5173만 허용하기 때문). vite.config.ts 참고.
 */
const viaProxy = import.meta.env.VITE_API_VIA_PROXY === 'true';

export const env = {
  apiBase: viaProxy ? new URL(apiBase || 'http://x/api').pathname.replace(/\/+$/, '') : apiBase,
  kakaoKey,
  viaProxy,
} as const;
