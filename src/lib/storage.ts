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
