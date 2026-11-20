import { useState } from 'react';
import { ApiError } from '../../api/client';
import { friendsApi } from '../../api/endpoints';
import type { FollowStatus } from '../../api/types';
import { useQuery } from '../../lib/useQuery';

/** 친구 화면 데이터: 친구 목록 + 아이디 검색 + 팔로우/취소 */
export function useFriends() {
  const friends = useQuery(() => friendsApi.list(), []);
  const [result, setResult] = useState<FollowStatus | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);

  const search = async (loginId: string) => {
    const q = loginId.trim().toLowerCase();
    if (!q) return;
    setSearching(true);
    setSearchError(null);
    setResult(null);
    try {
      setResult(await friendsApi.search(q));
    } catch (e) {
      setSearchError(e instanceof ApiError && e.code === 'NOT_FOUND' ? '그 아이디의 사용자가 없어요' : (e as Error).message);
    } finally {
      setSearching(false);
    }
  };

  const toggleFollow = async (u: FollowStatus) => {
    setBusyId(u.id);
    try {
      const r = u.iFollow ? await friendsApi.unfollow(u.id) : await friendsApi.follow(u.id);
      setResult((cur) => (cur?.id === r.id ? r : cur));
      await friends.reload();
    } catch (e) {
      setSearchError((e as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  return { friends, result, searchError, searching, search, toggleFollow, busyId };
}
