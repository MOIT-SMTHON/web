/** localStorage 래퍼 (키 접두사 moit.) — 사생활 모드 등에서 실패해도 앱이 죽지 않게 */
const P = 'moit.';
export const storage = {
  get<T>(key: string, fallback: T): T {
    try {
      const v = localStorage.getItem(P + key);
      return v === null ? fallback : (JSON.parse(v) as T);
    } catch {
      return fallback;
    }
  },
  set(key: string, value: unknown) {
    try {
      localStorage.setItem(P + key, JSON.stringify(value));
    } catch {
      /* ignore */
    }
  },
  remove(key: string) {
    try {
      localStorage.removeItem(P + key);
    } catch {
      /* ignore */
    }
  },
};

/** 이 브라우저에서 저장이 되는지 (사생활 보호 모드·모든 쿠키 차단이면 false → 새로고침하면 로그인이 풀림) */
export function storageWorks(): boolean {
  try {
    const k = P + '__probe';
    localStorage.setItem(k, '1');
    const ok = localStorage.getItem(k) === '1';
    localStorage.removeItem(k);
    return ok;
  } catch {
    return false;
  }
}

/** 브라우저가 저장 공간이 부족할 때 이 사이트 데이터를 지우지 않도록 요청 (지원할 때만, 실패해도 무시) */
export function requestPersistentStorage(): void {
  try {
    void navigator.storage?.persist?.().catch(() => {});
  } catch {
    /* ignore */
  }
}
