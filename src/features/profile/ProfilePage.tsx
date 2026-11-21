/** 내 프로필 (/me): 머리(숫자·소개) + 버튼(편집·친구·친구 추가) + 추억 격자(묻은 / 연). 설정은 /settings */
import { useState } from 'react';
import { Link } from 'react-router';
import { PageHeader } from '../../components/common/PageHeader';
import { Empty, ErrorState, Loading } from '../../components/common/States';
import { useProfile } from './useProfile';
import { ProfileHeader } from './ProfileHeader';
import { EditProfileSheet } from './EditProfileSheet';
import { CapsuleGrid, shortDate } from './CapsuleGrid';
import '../friends/friends.css';
import './profile.css';

export function ProfilePage() {
  const p = useProfile();
  const [tab, setTab] = useState<'mine' | 'opened'>('mine');
  const [editing, setEditing] = useState(false);
  const me = p.me.data;

  return (
    <main className="page">
      <PageHeader
        title="내 프로필"
        right={
          <Link className="btn btn-ghost btn-sm" to="/settings" aria-label="설정">
            ⚙ 설정
          </Link>
        }
      />
      {me ? (
        <ProfileHeader
          user={me}
          bio={me.bio}
          stats={[
            { label: '추억', value: me.stats.buriedCount, onClick: () => setTab('mine') },
            { label: '팔로워', value: me.stats.followerCount, to: '/friends?tab=followers', badge: me.stats.newFollowerCount },
            { label: '팔로잉', value: me.stats.followingCount, to: '/friends?tab=following' },
          ]}
        >
          <div className="profile-actions">
            <button type="button" className="btn btn-sm" onClick={() => setEditing(true)}>
              프로필 편집
            </button>
            <Link className="btn btn-sm" to="/friends">
              친구
            </Link>
            <Link className="btn btn-sm" to="/friends/add">
              친구 추가
            </Link>
          </div>
        </ProfileHeader>
      ) : p.me.error ? (
        <ErrorState error={p.me.error} onRetry={p.me.reload} />
      ) : (
        <Loading />
      )}

      <div className="segmented" role="tablist">
        <button role="tab" aria-pressed={tab === 'mine'} aria-selected={tab === 'mine'} onClick={() => setTab('mine')}>
          내가 묻은 추억
        </button>
        <button role="tab" aria-pressed={tab === 'opened'} aria-selected={tab === 'opened'} onClick={() => setTab('opened')}>
          내가 연 추억
        </button>
      </div>

      {tab === 'mine' ? (
        p.mine.loading && !p.mine.data ? (
          <Loading />
        ) : p.mine.error ? (
          <ErrorState error={p.mine.error} onRetry={p.mine.reload} />
        ) : !p.mine.data?.length ? (
          <Empty>
            아직 묻은 추억이 없어요.
            <Link className="btn btn-primary btn-sm" to="/capsules/new">
              첫 추억 묻기
            </Link>
          </Empty>
        ) : (
          <>
            {!!me?.stats.openedByFriendsCount && <p className="hint">친구 {me.stats.openedByFriendsCount}명이 내 추억을 열었어요</p>}
            <CapsuleGrid
              items={p.mine.data.map((c) => ({
                ...c,
                mine: true,
                caption: c.openedCount ? `${c.openedCount}명이 열었어요` : shortDate(c.createdAt),
              }))}
            />
          </>
        )
      ) : p.opened.loading && !p.opened.data ? (
        <Loading />
      ) : p.opened.error ? (
        <ErrorState error={p.opened.error} onRetry={p.opened.reload} />
      ) : !p.opened.data?.length ? (
        <Empty>아직 연 추억이 없어요. 친구의 추억에 100m까지 다가가면 열 수 있어요.</Empty>
      ) : (
        <CapsuleGrid items={p.opened.data.map((c) => ({ ...c, ownerName: c.owner.nickname, caption: c.owner.nickname }))} />
      )}

      {editing && me && <EditProfileSheet me={me} onChange={(m) => p.me.setData(() => m)} onClose={() => setEditing(false)} />}
    </main>
  );
}
