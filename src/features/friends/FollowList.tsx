/** 나를 팔로우한 사람 / 내가 팔로우한 사람 목록 */
import { Link } from 'react-router';
import type { FollowUser } from '../../api/types';
import { Empty, ErrorState, Loading } from '../../components/common/States';
import { Avatar } from '../../components/user/Avatar';
import { formatDate } from '../../lib/format';
import type { QueryState } from '../../lib/useQuery';
import type { useFriends } from './useFriends';

interface Props {
  kind: 'followers' | 'following';
  q: Pick<QueryState<unknown>, 'data' | 'error' | 'loading' | 'reload'>;
  items: FollowUser[] | undefined;
  f: ReturnType<typeof useFriends>;
}

export function FollowList({ kind, q, items: all, f, filter = (x) => x }: Props & { filter?(list: FollowUser[]): FollowUser[] }) {
  const items = all && filter(all);
  const followers = kind === 'followers';
  return (
    <>
      <p className="hint">
        {followers
          ? '나를 팔로우한 사람이에요. 맞팔로우하면 친구가 돼요.'
          : '내가 팔로우한 사람이에요. 상대도 나를 팔로우하면 친구가 돼요.'}
      </p>
      {f.listError && <p className="error-text">{f.listError}</p>}
      {q.loading && !q.data ? (
        <Loading />
      ) : q.error ? (
        <ErrorState error={q.error} onRetry={q.reload} />
      ) : all?.length && !items?.length ? (
        <Empty>찾는 사람이 없어요</Empty>
      ) : !items?.length ? (
        <Empty>{followers ? '아직 나를 팔로우한 사람이 없어요. 아이디나 QR을 친구에게 보여 주세요.' : '아직 팔로우한 사람이 없어요.'}</Empty>
      ) : (
        <ul className="list">
          {items.map((u) => {
            const busy = f.busyId === u.id;
            const isNew = followers && u.isNew;
            return (
              <li key={u.id} className={`user-row follow-row${isNew ? ' follow-row--new' : ''}`}>
                <Link className="user-link grow-link" to={`/u/${u.loginId}`}>
                  <Avatar user={u} />
                  <div className="grow">
                    <strong className="follow-name">
                      <span className="follow-nick">{u.nickname}</span>
                      {isNew && <span className="tag tag--new">새 팔로워</span>}
                      {!followers && u.iFollow && !u.followsMe && <span className="tag tag--muted">대기 중</span>}
                      {!followers && !u.iFollow && <span className="tag tag--muted">취소됨</span>}
                    </strong>
                    <span className="hint follow-meta">@{u.loginId}</span>
                    <span className="hint follow-meta">
                      {formatDate(u.followedAt)} {followers ? '나를 팔로우' : '팔로우'}
                    </span>
                  </div>
                </Link>
                {u.friend ? (
                  <span className="tag">친구</span>
                ) : followers ? (
                  // 나를 팔로우했는데 내가 아직 안 한 사람
                  <button className="btn btn-sm btn-primary" disabled={busy} onClick={() => void f.follow(u)}>
                    {busy ? '…' : '맞팔로우'}
                  </button>
                ) : u.iFollow ? (
                  // 내가 팔로우했는데 상대가 아직 안 한 사람
                  <button className="btn btn-sm" disabled={busy} onClick={() => void f.unfollow(u)}>
                    {busy ? '…' : '취소'}
                  </button>
                ) : (
                  // 방금 취소한 사람: 실수로 눌렀을 때 되돌릴 수 있게 남겨 둔다
                  <button className="btn btn-sm" disabled={busy} onClick={() => void f.follow(u)}>
                    {busy ? '…' : '다시 팔로우'}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
