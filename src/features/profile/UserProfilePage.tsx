/**
 * 다른 사람 프로필 (/u/:loginId). QR 링크(/add/:loginId)도 여기로 온다.
 *  - 숫자는 팔로워·팔로잉만. 추억 수는 보여 주지 않는다 (누가 추억을 묻었는지 미리 알 수 없게, 서버도 null)
 *  - 팔로우 / 맞팔로우 / 팔로우 취소, 나를 팔로우하면 "팔로워에서 삭제"
 *  - 함께 아는 친구, 내가 연 이 사람의 추억 (내 /me/opened에서 거름)
 */
import { useState } from 'react';
import { Link, Navigate, useParams } from 'react-router';
import { ApiError } from '../../api/client';
import { friendsApi, meApi, userApi } from '../../api/endpoints';
import type { FollowStatus, User, UserProfile } from '../../api/types';
import { useAuth } from '../../auth/AuthProvider';
import { PageHeader } from '../../components/common/PageHeader';
import { Empty, ErrorState, Loading } from '../../components/common/States';
import { Avatar } from '../../components/user/Avatar';
import { useQuery } from '../../lib/useQuery';
import { ProfileHeader } from './ProfileHeader';
import { CapsuleGrid, shortDate } from './CapsuleGrid';
import '../friends/friends.css';
import './profile.css';

function relationText(p: FollowStatus) {
  if (p.friend) return '친구예요. 서로의 추억을 발견할 수 있어요.';
  if (p.iFollow) return '팔로우했어요. 상대도 나를 팔로우하면 친구가 돼요.';
  if (p.followsMe) return '나를 팔로우하고 있어요. 맞팔로우하면 바로 친구가 돼요.';
  return '팔로우하고, 상대도 나를 팔로우하면 친구가 돼요.';
}

export function UserProfilePage() {
  const loginId = (useParams().loginId ?? '').toLowerCase();
  const { user } = useAuth();
  const q = useQuery(() => userApi.profile(loginId), [loginId], { enabled: !!loginId && loginId !== user?.loginId });
  const opened = useQuery(() => meApi.opened(), []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mutualOpen, setMutualOpen] = useState(false);

  if (user && loginId === user.loginId) return <Navigate to="/me" replace />;

  const p = q.data;
  /** 팔로우 상태가 바뀌면 숫자도 같이 고친다 (내 팔로우 → 상대 팔로워 수, 상대의 팔로우 → 상대 팔로잉 수) */
  const apply = (r: FollowStatus) =>
    q.setData((cur) =>
      cur && {
        ...cur,
        ...r,
        followerCount: cur.followerCount + (r.iFollow === cur.iFollow ? 0 : r.iFollow ? 1 : -1),
        followingCount: cur.followingCount + (r.followsMe === cur.followsMe ? 0 : r.followsMe ? 1 : -1),
      },
    );
  const run = async (fn: () => Promise<FollowStatus>) => {
    setBusy(true);
    setError(null);
    try {
      apply(await fn());
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const unfollow = (p: UserProfile) => {
    if (!window.confirm(p.friend ? `팔로우를 취소하면 ${p.nickname}님과 친구 관계가 끊어져요. 취소할까요?` : '팔로우를 취소할까요?')) return;
    void run(() => friendsApi.unfollow(p.id));
  };
  const removeFollower = (p: UserProfile) => {
    const msg = p.friend
      ? `${p.nickname}님을 팔로워에서 삭제하면 친구 관계도 끊어져요. 상대에게는 알리지 않아요. 삭제할까요?`
      : `${p.nickname}님을 팔로워에서 삭제할까요? 상대에게는 알리지 않아요.`;
    if (!window.confirm(msg)) return;
    void run(() => friendsApi.removeFollower(p.id));
  };

  const theirs = p ? (opened.data ?? []).filter((c) => c.owner.id === p.id) : [];

  return (
    <main className="page">
      <PageHeader title={p ? `@${p.loginId}` : '프로필'} back={-1} />
      {q.loading && !p ? (
        <Loading />
      ) : q.error ? (
        q.error instanceof ApiError && q.error.code === 'NOT_FOUND' ? (
          <Empty>그 아이디의 사용자가 없어요</Empty>
        ) : (
          <ErrorState error={q.error} onRetry={q.reload} />
        )
      ) : p ? (
        <>
          <ProfileHeader
            user={p}
            bio={p.bio}
            stats={[
              // 다른 사람의 추억 수는 보여 주지 않는다 (서버도 null). 혹시 숫자가 오면(내 프로필)만 표시
              ...(p.buriedCount != null ? [{ label: '추억', value: p.buriedCount }] : []),
              { label: '팔로워', value: p.followerCount },
              { label: '팔로잉', value: p.followingCount },
            ]}
          >
            {p.mutualFriendCount > 0 && <MutualLine p={p} onOpen={() => setMutualOpen(true)} />}
            <div className="profile-actions profile-actions--follow">
              {p.iFollow ? (
                <button type="button" className="btn btn-sm" disabled={busy} onClick={() => unfollow(p)}>
                  {p.friend ? '친구 ✓' : '팔로우 중'}
                </button>
              ) : (
                <button type="button" className="btn btn-sm btn-primary" disabled={busy} onClick={() => void run(() => friendsApi.follow(p.id))}>
                  {p.followsMe ? '맞팔로우' : '팔로우'}
                </button>
              )}
            </div>
            <p className="muted">{relationText(p)}</p>
            {p.followsMe && (
              <button type="button" className="btn btn-ghost btn-sm self-start" disabled={busy} onClick={() => removeFollower(p)}>
                팔로워에서 삭제
              </button>
            )}
            {error && <p className="error-text">{error}</p>}
          </ProfileHeader>

          <section className="stack">
            <h2 className="label">내가 연 {p.nickname}님의 추억 {theirs.length || ''}</h2>
            {opened.loading && !opened.data ? (
              <Loading />
            ) : theirs.length ? (
              <CapsuleGrid items={theirs.map((c) => ({ ...c, ownerName: c.owner.nickname, caption: shortDate(c.openedAt) }))} />
            ) : (
              <Empty>
                {p.friend
                  ? `아직 연 추억이 없어요. ${p.nickname}님의 추억은 그 장소 근처에 가야 발견돼요.`
                  : '친구가 되면 서로의 추억을 발견할 수 있어요.'}
              </Empty>
            )}
          </section>
        </>
      ) : null}
      {mutualOpen && p && <MutualSheet loginId={p.loginId} onClose={() => setMutualOpen(false)} />}
    </main>
  );
}

/** "OO님, OO님 외 N명과 함께 아는 친구" + 겹친 사진 */
function MutualLine({ p, onOpen }: { p: UserProfile; onOpen(): void }) {
  const names = p.mutualFriendsPreview.slice(0, 2).map((u) => `${u.nickname}님`);
  const rest = p.mutualFriendCount - names.length;
  return (
    <button type="button" className="mutual-line" onClick={onOpen}>
      <span className="avatar-stack" aria-hidden>
        {p.mutualFriendsPreview.slice(0, 3).map((u) => (
          <Avatar key={u.id} user={u} size={22} />
        ))}
      </span>
      <span className="hint">
        {names.join(', ')}
        {rest > 0 ? ` 외 ${rest}명` : ''}과 함께 아는 친구
      </span>
    </button>
  );
}

function MutualSheet({ loginId, onClose }: { loginId: string; onClose(): void }) {
  const q = useQuery<User[]>(() => userApi.mutualFriends(loginId), [loginId]);
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" role="dialog" aria-label="함께 아는 친구" onClick={(e) => e.stopPropagation()}>
        <div className="row-between">
          <strong>함께 아는 친구</strong>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            닫기
          </button>
        </div>
        {q.loading && !q.data ? (
          <Loading />
        ) : q.error ? (
          <ErrorState error={q.error} onRetry={q.reload} />
        ) : (
          <ul className="list">
            {(q.data ?? []).map((u) => (
              <li key={u.id}>
                <Link className="user-row user-link" to={`/u/${u.loginId}`} onClick={onClose}>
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
      </div>
    </div>
  );
}
