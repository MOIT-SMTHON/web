/** 친구 목록 (/friends?tab=friends|followers|following): 친구 / 팔로워 / 팔로잉 + 이름으로 거르기 + 친구 묶음. 사람을 누르면 프로필 */
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { PageHeader } from '../../components/common/PageHeader';
import { Empty, ErrorState, Loading } from '../../components/common/States';
import { Avatar } from '../../components/user/Avatar';
import type { User } from '../../api/types';
import { useFriends, type FriendsTab } from './useFriends';
import { FollowList } from './FollowList';
import { FriendGroupsSection } from './FriendGroupsSection';
import './friends.css';

const TABS: FriendsTab[] = ['friends', 'followers', 'following'];

export function FriendsPage() {
  const [params, setParams] = useSearchParams();
  const fromUrl = params.get('tab') as FriendsTab | null;
  const f = useFriends(fromUrl && TABS.includes(fromUrl) ? fromUrl : undefined);
  const [q, setQ] = useState('');
  const needle = q.trim().toLowerCase();
  const match = <T extends User>(list: T[]) =>
    needle ? list.filter((u) => u.nickname.toLowerCase().includes(needle) || u.loginId.includes(needle)) : list;

  const select = (t: FriendsTab) => {
    f.selectTab(t);
    setParams(t === 'friends' ? {} : { tab: t }, { replace: true });
  };
  const friends = f.friends.data && match(f.friends.data);

  return (
    <main className="page">
      <PageHeader
        title="친구"
        back="/me"
        right={
          <Link className="btn btn-sm" to="/friends/add">
            ＋ 친구 추가
          </Link>
        }
      />
      <section className="stack">
        <div className="segmented" role="tablist" aria-label="친구 목록">
          <button role="tab" aria-pressed={f.tab === 'friends'} aria-selected={f.tab === 'friends'} onClick={() => select('friends')}>
            친구 {f.friends.data?.length ?? ''}
          </button>
          <button role="tab" aria-pressed={f.tab === 'followers'} aria-selected={f.tab === 'followers'} onClick={() => select('followers')}>
            팔로워 {f.followers.data?.followers.length ?? ''}
            {f.newFollowerCount > 0 && <span className="count-badge" aria-label={`새 팔로워 ${f.newFollowerCount}명`}>{f.newFollowerCount}</span>}
          </button>
          <button role="tab" aria-pressed={f.tab === 'following'} aria-selected={f.tab === 'following'} onClick={() => select('following')}>
            팔로잉 {f.following.data?.following.length ?? ''}
          </button>
        </div>
        <input className="input" type="search" placeholder="이름이나 아이디로 거르기" value={q} onChange={(e) => setQ(e.target.value)} aria-label="목록에서 찾기" />

        {f.tab === 'friends' ? (
          <>
            <p className="hint">서로 팔로우한 사람이에요. 서로의 추억을 발견할 수 있어요.</p>
            {f.friends.loading && !f.friends.data ? (
              <Loading />
            ) : f.friends.error ? (
              <ErrorState error={f.friends.error} onRetry={f.friends.reload} />
            ) : !f.friends.data?.length ? (
              <Empty>
                아직 친구가 없어요.
                <Link className="btn btn-primary btn-sm" to="/friends/add">
                  친구 추가하기
                </Link>
              </Empty>
            ) : !friends?.length ? (
              <Empty>찾는 사람이 없어요</Empty>
            ) : (
              <ul className="list">
                {friends.map((u) => (
                  <li key={u.id}>
                    <Link className="user-row user-link" to={`/u/${u.loginId}`}>
                      <Avatar user={u} />
                      <div className="grow">
                        <strong>{u.nickname}</strong>
                        <span className="hint">@{u.loginId}</span>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </>
        ) : f.tab === 'followers' ? (
          <FollowList kind="followers" q={f.followers} items={f.followers.data?.followers} f={f} filter={match} />
        ) : (
          <FollowList kind="following" q={f.following} items={f.following.data?.following} f={f} filter={match} />
        )}
      </section>

      <FriendGroupsSection />
    </main>
  );
}
