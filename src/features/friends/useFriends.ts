import { useEffect, useRef, useState } from 'react';
import { ApiError } from '../../api/client';
import { friendsApi } from '../../api/endpoints';
import type { FollowStatus, FollowUser } from '../../api/types';
import { useQuery } from '../../lib/useQuery';

export type FriendsTab = 'friends' | 'followers' | 'following';

/** 목록의 한 사람을 팔로우/취소 응답으로 바꾼다 (followedAt·isNew는 그대로 둔다) */
const patch = (list: FollowUser[], r: FollowStatus) => list.map((u) => (u.id === r.id ? { ...u, ...r } : u));

/** 친구 화면 데이터: 친구 / 나를 팔로우한 사람 / 내가 팔로우한 사람 + 아이디 검색 + 팔로우·취소 */
export function useFriends() {
  const friends = useQuery(() => friendsApi.list(), []);
  const followers = useQuery(() => friendsApi.followers(), []);
  const following = useQuery(() => friendsApi.following(), []);
  const [tab, setTab] = useState<FriendsTab>('friends');
  const [result, setResult] = useState<FollowStatus | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);

  // 새 팔로워가 있으면 처음엔 팔로워 목록을 연다 (사용자가 고른 뒤엔 그대로)
  const picked = useRef(false);
  useEffect(() => {
    if (!picked.current && followers.data?.newCount) setTab('followers');
  }, [followers.data]);
  const selectTab = (t: FriendsTab) => {
    picked.current = true;
    setTab(t);
  };

  // 팔로워 목록을 실제로 보여 준 뒤 "봤음" 처리. 화면의 isNew 강조는 이번 방문 동안 그대로 둔다
  const seenSent = useRef(false);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (tab !== 'followers' || !followers.data || seenSent.current) return;
    seenSent.current = true;
    if (followers.data.newCount > 0)
      void friendsApi.markFollowersSeen().then(
        () => setSeen(true),
        () => { seenSent.current = false; },
      );
  }, [tab, followers.data]);
  /** 탭 배지용: 봤음 처리 뒤엔 0 */
  const newFollowerCount = seen ? 0 : (followers.data?.newCount ?? 0);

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

  /** 팔로우/취소 후 응답으로 모든 목록을 바로 고친다. 친구 목록은 서버에서 다시 받는다 */
  const apply = (r: FollowStatus) => {
    setResult((cur) => (cur?.id === r.id ? r : cur));
    followers.setData((d) => d && { ...d, followers: patch(d.followers, r) });
    following.setData((d) => {
      if (!d) return d;
      const has = d.following.some((u) => u.id === r.id);
      // 새로 팔로우한 사람은 맨 위에 넣는다 (최근 순). 취소한 사람은 "다시 팔로우"할 수 있게 남겨 둔다
      const list = has ? patch(d.following, r) : r.iFollow ? [{ ...r, followedAt: new Date().toISOString(), isNew: false }, ...d.following] : d.following;
      return { following: list, pendingCount: list.filter((u) => u.iFollow && !u.followsMe).length };
    });
    void friends.reload();
  };

  const run = async (u: FollowStatus, follow: boolean, onError: (m: string) => void) => {
    setBusyId(u.id);
    onError('');
    try {
      apply(follow ? await friendsApi.follow(u.id) : await friendsApi.unfollow(u.id));
    } catch (e) {
      onError((e as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  /** 검색 결과의 팔로우 버튼 */
  const toggleFollow = (u: FollowStatus) => run(u, !u.iFollow, (m) => setSearchError(m || null));
  /** 팔로워·팔로잉 목록의 버튼 */
  const follow = (u: FollowStatus) => run(u, true, (m) => setListError(m || null));
  const unfollow = (u: FollowStatus) => run(u, false, (m) => setListError(m || null));

  return { friends, followers, newFollowerCount, following, tab, selectTab, result, searchError, listError, searching, search, toggleFollow, follow, unfollow, busyId };
}
