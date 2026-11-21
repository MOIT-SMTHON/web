import { useEffect } from 'react';
import { meApi } from '../../api/endpoints';
import { useQuery } from '../../lib/useQuery';

/** 친구 버튼 배지: /me의 stats.newFollowerCount. 앱으로 돌아올 때(알림을 보고 온 경우 등) 다시 확인한다 */
export function useNewFollowerCount(): number {
  const me = useQuery(() => meApi.get(), []);
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') void me.reload();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [me.reload]);
  return me.data?.stats.newFollowerCount ?? 0;
}
