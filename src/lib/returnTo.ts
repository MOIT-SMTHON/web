/**
 * 로그인 전에 열었던 주소 (QR 친구 추가 링크 등). 로그인·가입을 마치면 그리로 돌아간다.
 * 로그인 → 가입 → 권한 안내로 화면이 바뀌어도 남도록 sessionStorage에 둔다.
 */
const KEY = 'moit.returnTo';

export function rememberReturnTo(path: string) {
  if (path === '/' || path.startsWith('/login') || path.startsWith('/signup')) return;
  try {
    sessionStorage.setItem(KEY, path);
  } catch {
    /* ignore */
  }
}

/** 돌아갈 주소 (지우지 않음 — 렌더 중에 여러 번 불려도 같은 값). 도착하면 clearReturnToIfAt이 지운다 */
export function peekReturnTo(fallback = '/'): string {
  try {
    const v = sessionStorage.getItem(KEY);
    return v && v.startsWith('/') && !v.startsWith('//') ? v : fallback;
  } catch {
    return fallback;
  }
}

/** 로그인한 채로 그 주소에 도착했으면 지운다 */
export function clearReturnToIfAt(path: string) {
  try {
    if (sessionStorage.getItem(KEY) === path) sessionStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}
