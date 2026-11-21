import { useState, type FormEvent } from 'react';
import { useAuth } from '../../auth/AuthProvider';
import { PageHeader } from '../../components/common/PageHeader';
import { Empty, ErrorState, Loading } from '../../components/common/States';
import { Avatar } from '../../components/user/Avatar';
import type { FollowStatus } from '../../api/types';
import { useFriends } from './useFriends';
import { FriendGroupsSection } from './FriendGroupsSection';
import { MyQrCard } from './MyQrCard';
import './friends.css';

function followLabel(u: FollowStatus) {
  if (u.friend) return '친구 · 팔로우 취소';
  if (u.iFollow) return '팔로우 중 · 취소';
  if (u.followsMe) return '맞팔로우';
  return '팔로우';
}

export function FriendsPage() {
  const { user } = useAuth();
  const f = useFriends();
  const [q, setQ] = useState('');

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void f.search(q);
  };

  return (
    <main className="page">
      <PageHeader title="친구" />
      <section className="card">
        <span className="label">내 아이디</span>
        <div className="row-between">
          <strong>{user?.loginId}</strong>
          <button className="btn btn-sm" onClick={() => user && navigator.clipboard?.writeText(user.loginId)}>
            복사
          </button>
        </div>
        <p className="hint">친구에게 아이디나 QR을 보여 주세요. 서로 팔로우하면 친구가 되고, 서로의 추억을 발견할 수 있어요.</p>
        {user && <MyQrCard loginId={user.loginId} />}
      </section>

      <section className="stack">
        <form className="row" onSubmit={submit}>
          <input className="input" placeholder="친구 아이디로 찾기" autoCapitalize="none" value={q} onChange={(e) => setQ(e.target.value)} aria-label="친구 아이디" />
          <button className="btn" disabled={!q.trim() || f.searching}>
            찾기
          </button>
        </form>
        {f.searchError && <p className="error-text">{f.searchError}</p>}
        {f.result && (
          <div className="card user-row">
            <Avatar user={f.result} />
            <div className="grow">
              <strong>{f.result.nickname}</strong>
              <span className="hint">
                @{f.result.loginId}
                {f.result.followsMe && !f.result.iFollow ? ' · 나를 팔로우해요' : ''}
              </span>
            </div>
            {f.result.id !== user?.id && (
              <button className={`btn btn-sm${f.result.iFollow ? '' : ' btn-primary'}`} disabled={f.busyId === f.result.id} onClick={() => void f.toggleFollow(f.result!)}>
                {followLabel(f.result)}
              </button>
            )}
          </div>
        )}
      </section>

      <section className="stack">
        <h2 className="label">친구 {f.friends.data ? f.friends.data.length : ''}</h2>
        {f.friends.loading && !f.friends.data ? (
          <Loading />
        ) : f.friends.error ? (
          <ErrorState error={f.friends.error} onRetry={f.friends.reload} />
        ) : !f.friends.data?.length ? (
          <Empty>아직 친구가 없어요. 아이디로 친구를 찾아 팔로우해 보세요.</Empty>
        ) : (
          <ul className="list">
            {f.friends.data.map((u) => (
              <li key={u.id} className="user-row">
                <Avatar user={u} />
                <div className="grow">
                  <strong>{u.nickname}</strong>
                  <span className="hint">@{u.loginId}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <FriendGroupsSection />
    </main>
  );
}
