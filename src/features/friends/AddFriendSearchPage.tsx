/** 친구 추가 (/friends/add): 내 아이디·QR·링크 보내기 + 아이디로 찾기 */
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { ApiError } from '../../api/client';
import { friendsApi } from '../../api/endpoints';
import type { FollowStatus } from '../../api/types';
import { useAuth } from '../../auth/AuthProvider';
import { PageHeader } from '../../components/common/PageHeader';
import { Avatar } from '../../components/user/Avatar';
import { MyQrCard } from './MyQrCard';
import './friends.css';

function followLabel(u: FollowStatus) {
  if (u.friend) return '친구 · 팔로우 취소';
  if (u.iFollow) return '팔로우 중 · 취소';
  if (u.followsMe) return '맞팔로우';
  return '팔로우';
}

export function AddFriendSearchPage() {
  const { user } = useAuth();
  const [q, setQ] = useState('');
  const [result, setResult] = useState<FollowStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  const search = async (e: FormEvent) => {
    e.preventDefault();
    const id = q.trim().toLowerCase();
    if (!id) return;
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      setResult(await friendsApi.search(id));
    } catch (err) {
      setError(err instanceof ApiError && err.code === 'NOT_FOUND' ? '그 아이디의 사용자가 없어요' : (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const toggle = async (u: FollowStatus) => {
    if (u.friend && !window.confirm(`팔로우를 취소하면 ${u.nickname}님과 친구 관계가 끊어져요. 취소할까요?`)) return;
    setBusy(true);
    setError(null);
    try {
      setResult(u.iFollow ? await friendsApi.unfollow(u.id) : await friendsApi.follow(u.id));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="page">
      <PageHeader title="친구 추가" back={-1} />
      <section className="card">
        <span className="label">내 아이디</span>
        <div className="row-between">
          <strong>{user?.loginId}</strong>
          <button
            className="btn btn-sm"
            onClick={() => {
              if (!user) return;
              void navigator.clipboard?.writeText(user.loginId);
              setCopied(true);
              window.setTimeout(() => setCopied(false), 1500);
            }}
          >
            {copied ? '복사됨' : '복사'}
          </button>
        </div>
        <p className="hint">친구에게 아이디나 QR을 보여 주세요. 서로 팔로우하면 친구가 되고, 서로의 추억을 발견할 수 있어요.</p>
        {user && <MyQrCard loginId={user.loginId} />}
      </section>

      <section className="stack">
        <form className="row" onSubmit={search}>
          <input className="input" placeholder="친구 아이디로 찾기" autoCapitalize="none" value={q} onChange={(e) => setQ(e.target.value)} aria-label="친구 아이디" />
          <button className="btn" disabled={!q.trim() || busy}>
            찾기
          </button>
        </form>
        {error && <p className="error-text">{error}</p>}
        {result && (
          <div className="card user-row search-result">
            <Link className="user-link grow-link" to={result.id === user?.id ? '/me' : `/u/${result.loginId}`}>
              <Avatar user={result} />
              <div className="grow">
                <strong>{result.nickname}</strong>
                <span className="hint">
                  @{result.loginId}
                  {result.followsMe && !result.iFollow ? ' · 나를 팔로우해요' : ''}
                </span>
              </div>
            </Link>
            {result.id !== user?.id && (
              <button className={`btn btn-sm${result.iFollow ? '' : ' btn-primary'}`} disabled={busy} onClick={() => void toggle(result)}>
                {followLabel(result)}
              </button>
            )}
          </div>
        )}
      </section>
    </main>
  );
}
