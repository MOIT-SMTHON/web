import { useState } from 'react';
import { Link } from 'react-router';
import { useAuth } from '../../auth/AuthProvider';
import { PageHeader } from '../../components/common/PageHeader';
import { Empty, ErrorState, Loading } from '../../components/common/States';
import { CapsuleIcon } from '../../components/capsule/CapsuleIcon';
import { useLocation } from '../../location/LocationProvider';
import { formatDate, mediaSummary } from '../../lib/format';
import { useProfile } from './useProfile';
import { ProfileEditor } from './ProfileEditor';
import { MyQrCard } from '../friends/MyQrCard';
import { PushToggle } from './PushToggle';
import { NotificationSettingsSection } from './NotificationSettingsSection';
import '../friends/friends.css';
import './profile.css';

const VIS: Record<string, string> = { FRIENDS: '친구 전체', SELECTED: '일부 친구', PRIVATE: '나만' };
const LOCK: Record<string, string> = { NONE: '잠금 없음', QUESTION: '질문 잠금', CUSTOM: '직접 쓴 질문', PIN: '비밀번호' };

export function ProfilePage() {
  const { logout } = useAuth();
  const loc = useLocation();
  const p = useProfile();
  const [tab, setTab] = useState<'mine' | 'opened'>('mine');

  return (
    <main className="page">
      <PageHeader title="내 정보" />
      {p.me.data ? (
        <section className="card">
          <ProfileEditor me={p.me.data} onChange={(m) => p.me.setData(() => m)} />
          <div className="stats">
            <div>
              <strong>{p.me.data.stats.buriedCount}</strong>
              <span>묻은 추억</span>
            </div>
            <div>
              <strong>{p.me.data.stats.openedCount}</strong>
              <span>연 추억</span>
            </div>
            <div>
              <strong>{p.me.data.stats.openedByFriendsCount}</strong>
              <span>내 추억을 연 친구</span>
            </div>
          </div>
        </section>
      ) : p.me.error ? (
        <ErrorState error={p.me.error} onRetry={p.me.reload} />
      ) : (
        <Loading />
      )}

      <div className="segmented" role="tablist">
        <button aria-pressed={tab === 'mine'} onClick={() => setTab('mine')}>
          내가 묻은 추억
        </button>
        <button aria-pressed={tab === 'opened'} onClick={() => setTab('opened')}>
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
          <ul className="list">
            {p.mine.data.map((c) => (
              <li key={c.id}>
                <Link className="capsule-row" to={`/capsules/${c.id}`}>
                  {c.thumbnailUrl ? <img className="capsule-thumb" src={c.thumbnailUrl} alt="" /> : <CapsuleIcon state="opened" mine />}
                  <div className="grow">
                    <strong>{c.placeName || '이름 없는 장소'}</strong>
                    <span className="hint">
                      {formatDate(c.createdAt)} · {VIS[c.visibility]} · {LOCK[c.lockType]}
                      {c.openedCount ? ` · ${c.openedCount}명이 열었어요` : ''}
                    </span>
                    <span className="muted ellipsis">{c.bodyPreview || mediaSummary(c)}</span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )
      ) : p.opened.loading && !p.opened.data ? (
        <Loading />
      ) : p.opened.error ? (
        <ErrorState error={p.opened.error} onRetry={p.opened.reload} />
      ) : !p.opened.data?.length ? (
        <Empty>아직 연 추억이 없어요. 친구의 추억에 100m까지 다가가면 열 수 있어요.</Empty>
      ) : (
        <ul className="list">
          {p.opened.data.map((c) => (
            <li key={c.id}>
              <Link className="capsule-row" to={`/capsules/${c.id}`}>
                {c.thumbnailUrl ? <img className="capsule-thumb" src={c.thumbnailUrl} alt="" /> : <CapsuleIcon state="opened" ownerName={c.owner.nickname} />}
                <div className="grow">
                  <strong>{c.placeName || '이름 없는 장소'}</strong>
                  <span className="hint">
                    {c.owner.nickname}의 추억 · {formatDate(c.openedAt)}에 열었어요
                  </span>
                  <span className="muted ellipsis">{c.bodyPreview || mediaSummary(c)}</span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <section className="card">
        {loc.demo.allowed && (
          <div className="row-between">
            <div className="stack" style={{ gap: 0 }}>
              <strong>테스트·데모 모드</strong>
              <span className="hint">지도를 길게 눌러 가상 위치로 이동해요 (걷지 않고 400→200→100m 확인)</span>
            </div>
            <button className="btn btn-sm" aria-pressed={loc.demo.enabled} onClick={() => loc.demo.setEnabled(!loc.demo.enabled)}>
              {loc.demo.enabled ? '끄기' : '켜기'}
            </button>
          </div>
        )}
        {p.me.data && (
          <div className="stack">
            <strong>친구 추가 QR</strong>
            <MyQrCard loginId={p.me.data.loginId} />
          </div>
        )}
        <PushToggle />
        <NotificationSettingsSection />
        <Link className="btn btn-sm" to="/permissions">
          권한 안내 다시 보기
        </Link>
      </section>
      <button className="btn btn-danger btn-block" onClick={() => void logout()}>
        로그아웃
      </button>
    </main>
  );
}
