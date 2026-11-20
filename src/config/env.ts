/** 환경 변수는 여기서만 읽는다. */
const apiBase = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/+$/, '') ?? '';
const kakaoKey = (import.meta.env.VITE_KAKAO_JS_KEY as string | undefined) ?? '';

if (!apiBase) console.error('VITE_API_BASE_URL이 비어 있어요 (.env 확인)');
if (!kakaoKey) console.error('VITE_KAKAO_JS_KEY가 비어 있어요 (.env 확인)');

export const env = {
  apiBase,
  kakaoKey,
} as const;
