/** QR·링크로 들어온 친구 추가 (/add/:loginId): 그 사람을 보여주고 [팔로우] 한 번 */
import { useEffect } from 'react';
import { Link, useParams } from 'react-router';
import { useAuth } from '../../auth/AuthProvider';
import { PageHeader } from '../../components/common/PageHeader';
import { Loading } from '../../components/common/States';
import { Avatar } from '../../components/user/Avatar';
import { useFriends } from './useFriends';

export function AddFriendPage() {
  const loginId = (useParams().loginId ?? '').toLowerCase();
  const { user } = useAuth();
  const f = useFriends();

  useEffect(() => {
    if (loginId) void f.search(loginId);
  }, [loginId]); // eslint-disable-line react-hooks/exhaustive-deps

  const r = f.result;
  return (
    <main className="page">
      <PageHeader title="친구 추가" />
      {f.searching && <Loading />}
      {f.searchError && <p className="error-text">{f.searchError}</p>}
      {r && (
        <section className="card stack">
          <div className="user-row">
            <Avatar user={r} size={56} />
            <div className="grow">
              <strong>{r.nickname}</strong>
              <span className="hint">@{r.loginId}</span>
            </div>
          </div>
          {r.id === user?.id ? (
            <p className="muted">내 QR이에요. 친구에게 보여 주세요.</p>
          ) : (
            <>
              <p className="muted">
                {r.friend
                  ? '이미 친구예요. 서로의 추억을 발견할 수 있어요.'
                  : r.iFollow
                    ? '팔로우했어요. 상대도 나를 팔로우하면 친구가 돼요.'
                    : r.followsMe
                      ? '나를 팔로우하고 있어요. 맞팔로우하면 바로 친구가 돼요.'
                      : '팔로우하고, 상대도 나를 팔로우하면 친구가 돼요.'}
              </p>
              {!r.iFollow && (
                <button className="btn btn-primary btn-block" disabled={f.busyId === r.id} onClick={() => void f.toggleFollow(r)}>
                  {r.followsMe ? '맞팔로우' : '팔로우'}
                </button>
              )}
            </>
          )}
        </section>
      )}
      <Link className="btn btn-block" to="/friends">
        친구 목록으로
      </Link>
    </main>
  );
}
