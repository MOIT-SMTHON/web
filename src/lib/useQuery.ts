import { useCallback, useEffect, useRef, useState } from 'react';

export interface QueryState<T> {
  data: T | undefined;
  error: Error | null;
  loading: boolean;
  reload(): Promise<void>;
  setData(updater: (prev: T | undefined) => T | undefined): void;
}

/** 아주 작은 데이터 가져오기 훅. fn이 바뀌면(deps) 다시 부른다 */
export function useQuery<T>(fn: () => Promise<T>, deps: unknown[], opts: { enabled?: boolean } = {}): QueryState<T> {
  const { enabled = true } = opts;
  const [data, setDataState] = useState<T>();
  const [error, setError] = useState<Error | null>(null);
  const [loading, setLoading] = useState(enabled);
  const seq = useRef(0);
  const fnRef = useRef(fn);
  fnRef.current = fn;

  const run = useCallback(async () => {
    const my = ++seq.current;
    setLoading(true);
    setError(null);
    try {
      const r = await fnRef.current();
      if (my === seq.current) setDataState(r);
    } catch (e) {
      if (my === seq.current) setError(e as Error);
    } finally {
      if (my === seq.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (enabled) void run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, ...deps]);

  return { data, error, loading, reload: run, setData: (u) => setDataState((p) => u(p)) };
}
